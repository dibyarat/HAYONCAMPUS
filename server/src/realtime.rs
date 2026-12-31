use dashmap::DashMap;
use serde::Serialize;
use tokio::sync::mpsc;
use uuid::Uuid;

#[derive(Default)]
pub struct RealtimeHub {
    connections: DashMap<Uuid, Vec<mpsc::UnboundedSender<String>>>,
}

impl RealtimeHub {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn subscribe(&self, user_id: Uuid) -> mpsc::UnboundedReceiver<String> {
        let (tx, rx) = mpsc::unbounded_channel();
        self.connections.entry(user_id).or_default().push(tx);
        rx
    }

    pub fn send_json<T: Serialize>(&self, user_id: Uuid, payload: &T) {
        let Ok(text) = serde_json::to_string(payload) else {
            return;
        };
        if let Some(mut senders) = self.connections.get_mut(&user_id) {
            senders.retain(|tx| tx.send(text.clone()).is_ok());
        }
    }
}
