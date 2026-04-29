#[derive(Debug, Clone, sqlx::FromRow, serde::Serialize, serde::Deserialize)]
pub struct Vehicle {
    pub vehicle_id: uuid::Uuid,
    pub client_id: uuid::Uuid,
    pub license_number: String,
    pub model: Option<String>,
    pub year: Option<i32>,
}
