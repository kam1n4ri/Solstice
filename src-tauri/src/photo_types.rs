use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoAssetInfo {
    pub asset_id: String,
    pub width: u32,
    pub height: u32,
    pub mime: String,
    pub byte_size: u64,
    pub file_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoOpenResult {
    pub success: bool,
    pub canceled: Option<bool>,
    pub kind: Option<String>, // "project" | "image"
    pub file_path: Option<String>,
    pub file_name: Option<String>,
    pub project_json: Option<String>,
    pub asset: Option<PhotoAssetInfo>,
    pub error: Option<String>,
}

impl PhotoOpenResult {
    pub fn err(msg: impl Into<String>) -> Self {
        Self {
            success: false,
            canceled: None,
            kind: None,
            file_path: None,
            file_name: None,
            project_json: None,
            asset: None,
            error: Some(msg.into()),
        }
    }

    pub fn canceled() -> Self {
        Self {
            success: false,
            canceled: Some(true),
            kind: None,
            file_path: None,
            file_name: None,
            project_json: None,
            asset: None,
            error: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoSaveResult {
    pub success: bool,
    pub file_path: Option<String>,
    pub file_name: Option<String>,
    pub canceled: Option<bool>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhotoRecentItem {
    pub file_path: String,
    pub file_name: String,
    pub file_size: u64,
    pub last_modified: u64,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub preview_data_url: Option<String>,
}
