#[derive(Debug, Clone, sqlx::FromRow, serde::Serialize, serde::Deserialize)]
pub struct Home {
    pub home_id: uuid::Uuid,
    pub client_id: uuid::Uuid,
    pub address: String,
    pub square_footage: Option<i32>,
}
