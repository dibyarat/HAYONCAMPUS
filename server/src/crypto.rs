use aes_gcm::{
    Aes256Gcm, Nonce,
    aead::{Aead, KeyInit},
};
use anyhow::{Result, anyhow};
use argon2::{
    Argon2,
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString, rand_core::OsRng},
};
use hmac::{Hmac, Mac};
use rand::RngCore;
use sha2::{Digest, Sha256};

type HmacSha256 = Hmac<Sha256>;

#[derive(Clone)]
pub struct Crypto {
    enc_key: [u8; 32],
    blind_key: [u8; 32],
}

impl Crypto {
    pub fn new(enc_key: [u8; 32], blind_key: [u8; 32]) -> Self {
        Self { enc_key, blind_key }
    }

    pub fn normalize_email(email: &str) -> String {
        email.trim().to_ascii_lowercase()
    }

    /// Blind index for exact-match lookup of normalized emails without storing plaintext.
    pub fn email_blind_index(&self, normalized_email: &str) -> Vec<u8> {
        let mut mac = <HmacSha256 as Mac>::new_from_slice(&self.blind_key)
            .expect("HMAC accepts any key size");
        mac.update(normalized_email.as_bytes());
        mac.finalize().into_bytes().to_vec()
    }

    /// AES-256-GCM encryption: returns 12-byte nonce || ciphertext+tag.
    pub fn encrypt_string(&self, plaintext: &str) -> Result<Vec<u8>> {
        let cipher =
            Aes256Gcm::new_from_slice(&self.enc_key).map_err(|e| anyhow!("aes key init: {e}"))?;
        let mut nonce_bytes = [0u8; 12];
        rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from_slice(&nonce_bytes);
        let ct = cipher
            .encrypt(nonce, plaintext.as_bytes())
            .map_err(|e| anyhow!("encrypt failed: {e}"))?;
        let mut out = Vec::with_capacity(12 + ct.len());
        out.extend_from_slice(&nonce_bytes);
        out.extend_from_slice(&ct);
        Ok(out)
    }

    pub fn decrypt_string(&self, blob: &[u8]) -> Result<String> {
        if blob.len() < 13 {
            return Err(anyhow!("ciphertext too short"));
        }
        let cipher =
            Aes256Gcm::new_from_slice(&self.enc_key).map_err(|e| anyhow!("aes key init: {e}"))?;
        let nonce = Nonce::from_slice(&blob[..12]);
        let pt = cipher
            .decrypt(nonce, &blob[12..])
            .map_err(|e| anyhow!("decrypt failed: {e}"))?;
        String::from_utf8(pt).map_err(|e| anyhow!("utf8 decode: {e}"))
    }

    pub fn hash_password(password: &str) -> Result<String> {
        let salt = SaltString::generate(&mut OsRng);
        let hash = Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map_err(|e| anyhow!("argon2 hash failed: {e}"))?;
        Ok(hash.to_string())
    }

    pub fn verify_password(password: &str, hash: &str) -> bool {
        let Ok(parsed) = PasswordHash::new(hash) else {
            return false;
        };
        Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .is_ok()
    }

    pub fn random_token_hex(num_bytes: usize) -> String {
        let mut buf = vec![0u8; num_bytes];
        rand::rngs::OsRng.fill_bytes(&mut buf);
        hex::encode(buf)
    }

    pub fn random_otp_6() -> String {
        let mut buf = [0u8; 4];
        rand::rngs::OsRng.fill_bytes(&mut buf);
        let n = u32::from_be_bytes(buf) % 1_000_000;
        format!("{n:06}")
    }

    pub fn sha256(input: &[u8]) -> Vec<u8> {
        let mut hasher = Sha256::new();
        hasher.update(input);
        hasher.finalize().to_vec()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_encrypt_and_blind_index() {
        let c = Crypto::new([7u8; 32], [9u8; 32]);
        let email = "Student@University.EDU";
        let norm = Crypto::normalize_email(email);
        assert_eq!(norm, "student@university.edu");
        let blob = c.encrypt_string(&norm).unwrap();
        assert_ne!(blob, norm.as_bytes());
        assert_eq!(c.decrypt_string(&blob).unwrap(), norm);
        assert_eq!(
            c.email_blind_index(&norm),
            c.email_blind_index("student@university.edu")
        );
    }

    #[test]
    fn password_hash_and_verify() {
        let h = Crypto::hash_password("super-secret-password").unwrap();
        assert!(Crypto::verify_password("super-secret-password", &h));
        assert!(!Crypto::verify_password("wrong-password", &h));
    }
}
