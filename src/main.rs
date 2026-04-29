use crate::models::*;
mod models;

use axum::http::Method;
use axum::http::StatusCode;
use axum::{
    Json, Router,
    extract::{self, Path, Query},
    routing::{get, post},
};
use minio_rsc::{Minio, client::PresignedArgs, provider::StaticProvider};
use reqwest;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::PgPool;
use sqlx::types::chrono::Utc;
use sqlx::{postgres::PgPoolOptions, prelude::FromRow};
use std::collections::HashMap;
use std::env;
use std::net::SocketAddr;
use std::result::Result;
use std::sync::Arc;
use tower_http::cors::{AllowOrigin, CorsLayer};

use axum::response::{Html, IntoResponse};
use tower::service_fn;
use tower_http::services::ServeDir;

async fn health() -> String {
    "healthy".to_string()
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let db_url = env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgres://dbuser:p@localhost:1111/data".to_string());
    let pool = PgPoolOptions::new()
        .max_connections(100)
        .connect(&db_url)
        .await?;

    let migrate = sqlx::migrate!("./migrations").run(&pool).await;

    match migrate {
        Ok(_) => println!("Migrations applied successfully."),
        Err(e) => eprintln!("Error applying migrations: {}", e),
    };

    let static_service =
        ServeDir::new("frontend/build").not_found_service(service_fn(|_req| async {
            match tokio::fs::read_to_string("frontend/build/index.html").await {
                Ok(body) => Ok((StatusCode::OK, Html(body)).into_response()),
                Err(err) => Ok((
                    StatusCode::INTERNAL_SERVER_ERROR,
                    format!("Failed to read index.html: {}", err),
                )
                    .into_response()),
            }
        }));

    // CORS_ORIGINS env var controls allowed origins.
    // Set to "*" to allow any origin (recommended for Cloudflare tunnel deployments).
    // Set to a comma-separated list (e.g. "https://app.example.com,https://example.com")
    // to restrict to specific origins. Defaults to localhost:3000 for local dev.
    let cors_origins_env =
        env::var("CORS_ORIGINS").unwrap_or_else(|_| "http://localhost:3000".to_string());

    let cors_layer = if cors_origins_env.trim() == "*" {
        CorsLayer::new()
            .allow_origin(tower_http::cors::Any)
            .allow_methods([Method::GET, Method::POST])
            .allow_headers(tower_http::cors::Any)
    } else {
        let origins: Vec<axum::http::HeaderValue> = cors_origins_env
            .split(',')
            .filter_map(|s| s.trim().parse().ok())
            .collect();
        CorsLayer::new()
            .allow_origin(AllowOrigin::list(origins))
            .allow_methods([Method::GET, Method::POST])
            .allow_headers(tower_http::cors::Any)
    };

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/get_clients", get(get_client_id_name_phone))
        .route("/api/post_client", post(post_client))
        .route("/api/post_home", post(post_home))
        .route("/api/post_vehicle", post(post_vehicle))
        .route("/api/python", get(python))
        .route(
            "/api/get_vehicle",
            get(get_vehicle_id_license_number_model_year_client_id),
        )
        .route(
            "/api/get_home",
            get(get_home_id_address_square_footage_client_id),
        )
        .fallback_service(static_service)
        .layer(cors_layer)
        .with_state(pool);

    let listener = tokio::net::TcpListener::bind("0.0.0.0:8081").await.unwrap();

    axum::serve(listener, app).await.unwrap();
    Ok(())
}

// db teble names have a s at the end that is removed in struct name
// you will need to add serde Deserialize and Deserialize to the structs
pub async fn post_client(
    extract::State(pool): extract::State<PgPool>,
    Json(payload): Json<Client>,
) -> Json<Value> {
    // change hardcoded number of values
    let query = "INSERT INTO clients (name, email, phone) VALUES ($1, $2, $3) RETURNING *";

    //// what is bound is wrong
    let q = sqlx::query_as::<_, Client>(&query)
        .bind(payload.name)
        .bind(payload.email)
        .bind(payload.phone);

    let result = q.fetch_one(&pool).await;

    match result {
        Ok(value) => Json(json!({"res": "success", "data": value})),
        Err(e) => Json(json!({"res": format!("error: {}", e)})),
    }
}

// db teble names have a s at the end that is removed in struct name
// you will need to add serde Deserialize and Deserialize to the structs
pub async fn post_vehicle(
    extract::State(pool): extract::State<PgPool>,
    Json(payload): Json<Vehicle>,
) -> Json<Value> {
    // change hardcoded number of values
    let query = "INSERT INTO vehicles (client_id, license_number, model, year) VALUES ($1, $2, $3, $4) RETURNING *";

    //// what is bound is wrong
    let q = sqlx::query_as::<_, Vehicle>(&query)
        .bind(payload.client_id)
        .bind(payload.license_number)
        .bind(payload.model)
        .bind(payload.year);

    let result = q.fetch_one(&pool).await;

    match result {
        Ok(value) => Json(json!({"res": "success", "data": value})),
        Err(e) => Json(json!({"res": format!("error: {}", e)})),
    }
}

// db teble names have a s at the end that is removed in struct name
// you will need to add serde Deserialize and Deserialize to the structs
pub async fn post_home(
    extract::State(pool): extract::State<PgPool>,
    Json(payload): Json<Home>,
) -> Json<Value> {
    // change hardcoded number of values
    let query =
        "INSERT INTO homes (client_id, address, square_footage) VALUES ($1, $2, $3) RETURNING *";

    //// what is bound is wrong
    let q = sqlx::query_as::<_, Home>(&query)
        .bind(payload.client_id)
        .bind(payload.address)
        .bind(payload.square_footage);

    let result = q.fetch_one(&pool).await;

    match result {
        Ok(value) => Json(json!({"res": "success", "data": value})),
        Err(e) => Json(json!({"res": format!("error: {}", e)})),
    }
}

async fn get_client_id_name_phone(extract::State(pool): extract::State<PgPool>) -> Json<Value> {
    let query = "SELECT * FROM clients";
    let q = sqlx::query_as::<_, Client>(&query);

    let result = q.fetch_all(&pool).await;

    match result {
        Ok(clients) => Json(json!({
            "status": "success",
            "data": clients
        })),
        Err(e) => Json(json!({
            "status": "error",
            "error": format!("{}", e)
        })),
    }
}

async fn python() -> Result<Json<Value>, (StatusCode, String)> {
    // Call the Python FastAPI service
    let client = reqwest::Client::new();
    let res = client
        .get("http://python:8003/chat") // Use service name and correct port
        .send()
        .await
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                format!("Request failed: {}", e),
            )
        })?;

    if res.status().is_client_error() || res.status().is_server_error() {
        return Err((
            StatusCode::BAD_REQUEST,
            format!("Error from Python service: {}", res.status()),
        ));
    }

    let json_response: Value = res.json().await.map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Failed to parse JSON: {}", e),
        )
    })?;

    Ok(Json(json!({"payload": json_response})))
}

#[derive(Debug, Deserialize)]
struct client_id_query {
    client_id: uuid::Uuid,
}

async fn get_vehicle_id_license_number_model_year_client_id(
    match_val: Query<client_id_query>,
    extract::State(pool): extract::State<PgPool>,
) -> Json<Value> {
    let query = format!("SELECT * FROM vehicles WHERE client_id = $1");
    let q = sqlx::query_as::<_, Vehicle>(&query).bind(match_val.client_id.clone());

    let elemint = q.fetch_optional(&pool).await;

    match elemint {
        Ok(Some(elemint)) => Json(json!({
            "status": "success",
            "payload": {
            "vehicle_id": elemint.vehicle_id,
        "license_number": elemint.license_number,
        "model": elemint.model,
        "year": elemint.year,

            }
        })),
        Ok(None) => Json(json!({
            "status": "error",
            "error": "User not found"
        })),
        _ => Json(json!({
            "status": "error",
            "error": "User not found"
        })),
    }
}

async fn get_home_id_address_square_footage_client_id(
    match_val: Query<client_id_query>,
    extract::State(pool): extract::State<PgPool>,
) -> Json<Value> {
    let query = format!("SELECT * FROM homes WHERE client_id = $1");
    let q = sqlx::query_as::<_, Home>(&query).bind(match_val.client_id.clone());

    let elemint = q.fetch_optional(&pool).await;

    match elemint {
        Ok(Some(elemint)) => Json(json!({
            "status": "success",
            "payload": {
            "home_id": elemint.home_id,
        "address": elemint.address,
        "square_footage": elemint.square_footage,

            }
        })),
        Ok(None) => Json(json!({
            "status": "error",
            "error": "User not found"
        })),
        _ => Json(json!({
            "status": "error",
            "error": "User not found"
        })),
    }
}
