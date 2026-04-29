#[derive(Debug, Clone, sqlx::FromRow, serde::Serialize, serde::Deserialize)]
pub struct Client {
    pub client_id: uuid::Uuid,
    pub name: Option<String>,
    pub email: String,
    pub phone: Option<String>,
}
