use crate::config::{Config, StorageMode};
use crate::error::{AppError, AppResult};
use anyhow::{Context, Result};
use image::{ImageFormat, ImageReader};
use object_store::aws::AmazonS3Builder;
use object_store::local::LocalFileSystem;
use object_store::path::Path as ObjPath;
use object_store::{ObjectStore, PutPayload};
use std::io::Cursor;
use std::sync::Arc;
use uuid::Uuid;

pub const MAX_IMAGE_BYTES: usize = 8 * 1024 * 1024; // 8 MB
const MAX_DIMENSION: u32 = 2048;

pub struct ProcessedImage {
    pub bytes: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub content_type: &'static str,
    pub ext: &'static str,
}

/// Decodes and re-encodes an image from raw bytes, stripping all EXIF/GPS/IPTC/XMP metadata
/// and capping dimensions to `MAX_DIMENSION`.
pub fn sanitize_image(raw: &[u8]) -> AppResult<ProcessedImage> {
    if raw.is_empty() {
        return Err(AppError::Validation("Uploaded file is empty.".into()));
    }
    if raw.len() > MAX_IMAGE_BYTES {
        return Err(AppError::Validation("Image must be at most 8 MB.".into()));
    }

    let reader = ImageReader::new(Cursor::new(raw))
        .with_guessed_format()
        .map_err(|_| AppError::Validation("Unsupported image format.".into()))?;

    let format = reader
        .format()
        .ok_or_else(|| AppError::Validation("Could not detect image format.".into()))?;

    if !matches!(
        format,
        ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP | ImageFormat::Gif
    ) {
        return Err(AppError::Validation(
            "Only JPEG, PNG, WebP, and GIF images are allowed.".into(),
        ));
    }

    let mut img = reader
        .decode()
        .map_err(|_| AppError::Validation("Invalid or corrupted image.".into()))?;

    if img.width() > MAX_DIMENSION || img.height() > MAX_DIMENSION {
        img = img.resize(
            MAX_DIMENSION,
            MAX_DIMENSION,
            image::imageops::FilterType::Lanczos3,
        );
    }

    let width = img.width();
    let height = img.height();

    // Always re-encode to PNG or JPEG so zero original EXIF/GPS/XMP chunks survive.
    let (out_fmt, content_type, ext) = match format {
        ImageFormat::Jpeg => (ImageFormat::Jpeg, "image/jpeg", "jpg"),
        _ => (ImageFormat::Png, "image/png", "png"),
    };

    let mut buf = Cursor::new(Vec::new());
    if out_fmt == ImageFormat::Jpeg {
        let rgb = img.to_rgb8();
        rgb.write_to(&mut buf, ImageFormat::Jpeg)
            .map_err(|e| AppError::Internal(anyhow::anyhow!("jpeg encode: {e}")))?;
    } else {
        img.write_to(&mut buf, ImageFormat::Png)
            .map_err(|e| AppError::Internal(anyhow::anyhow!("png encode: {e}")))?;
    }

    Ok(ProcessedImage {
        bytes: buf.into_inner(),
        width,
        height,
        content_type,
        ext,
    })
}

#[derive(Clone)]
pub struct Storage {
    store: Arc<dyn ObjectStore>,
}

impl Storage {
    pub fn from_config(cfg: &Config) -> Result<Self> {
        let store: Arc<dyn ObjectStore> = match cfg.storage_mode {
            StorageMode::Local => {
                std::fs::create_dir_all(&cfg.storage_local_dir)
                    .context("create STORAGE_LOCAL_DIR")?;
                Arc::new(LocalFileSystem::new_with_prefix(&cfg.storage_local_dir)?)
            }
            StorageMode::S3 => {
                let bucket = cfg
                    .s3_bucket
                    .as_deref()
                    .context("S3_BUCKET required when STORAGE_MODE=s3")?;
                let mut builder = AmazonS3Builder::new()
                    .with_bucket_name(bucket)
                    .with_region(&cfg.s3_region);
                if let Some(ep) = &cfg.s3_endpoint {
                    builder = builder.with_endpoint(ep);
                }
                if let Some(ak) = &cfg.s3_access_key_id {
                    builder = builder.with_access_key_id(ak);
                }
                if let Some(sk) = &cfg.s3_secret_access_key {
                    builder = builder.with_secret_access_key(sk);
                }
                Arc::new(builder.build()?)
            }
        };
        Ok(Self { store })
    }

    pub async fn put_image(&self, prefix: &str, img: &ProcessedImage) -> AppResult<String> {
        let key = format!("{prefix}/{}.{}", Uuid::new_v4(), img.ext);
        let path = ObjPath::from(key.as_str());
        self.store
            .put(&path, PutPayload::from(img.bytes.clone()))
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("storage put: {e}")))?;
        Ok(key)
    }

    pub async fn get(&self, key: &str) -> AppResult<(Vec<u8>, &'static str)> {
        if key.contains("..") || key.starts_with('/') {
            return Err(AppError::NotFound("media not found".into()));
        }
        let path = ObjPath::from(key);
        let res = self.store.get(&path).await.map_err(|e| match e {
            object_store::Error::NotFound { .. } => AppError::NotFound("media not found".into()),
            other => AppError::Internal(anyhow::anyhow!("storage get: {other}")),
        })?;
        let bytes = res
            .bytes()
            .await
            .map_err(|e| AppError::Internal(anyhow::anyhow!("storage bytes: {e}")))?;
        let content_type = if key.ends_with(".jpg") || key.ends_with(".jpeg") {
            "image/jpeg"
        } else if key.ends_with(".webp") {
            "image/webp"
        } else {
            "image/png"
        };
        Ok((bytes.to_vec(), content_type))
    }

    pub async fn delete(&self, key: &str) {
        let path = ObjPath::from(key);
        let _ = self.store.delete(&path).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_strips_exif_app1_from_jpeg() {
        // Build a minimal 2x2 JPEG, then inject a fake EXIF APP1 marker segment right after SOI.
        let img = image::RgbImage::from_pixel(2, 2, image::Rgb([10, 20, 30]));
        let mut orig = Cursor::new(Vec::new());
        img.write_to(&mut orig, ImageFormat::Jpeg).unwrap();
        let orig_bytes = orig.into_inner();
        assert_eq!(&orig_bytes[0..2], &[0xFF, 0xD8]);

        let exif_payload = b"Exif\0\0FAKE_GPS_LOCATION_SECRET";
        let seg_len = (exif_payload.len() + 2) as u16;
        let mut with_exif = Vec::new();
        with_exif.extend_from_slice(&orig_bytes[0..2]);
        with_exif.extend_from_slice(&[0xFF, 0xE1]);
        with_exif.extend_from_slice(&seg_len.to_be_bytes());
        with_exif.extend_from_slice(exif_payload);
        with_exif.extend_from_slice(&orig_bytes[2..]);

        assert!(with_exif.windows(16).any(|w| w == b"FAKE_GPS_LOCATIO"));

        let cleaned = sanitize_image(&with_exif).unwrap();
        assert_eq!(cleaned.width, 2);
        assert_eq!(cleaned.height, 2);
        assert!(!cleaned.bytes.windows(16).any(|w| w == b"FAKE_GPS_LOCATIO"));
    }
}
