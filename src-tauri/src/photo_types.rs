use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct PhotoWorkingCopyRecord {
    pub external_path: String,
    pub working_copy_path: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PhotoOpenResponse {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    #[serde(rename = "sourcePath")]
    pub source_path: Option<String>,
    pub title: Option<String>,
    #[serde(rename = "isProject")]
    pub is_project: Option<bool>,
    #[serde(rename = "projectJson")]
    pub project_json: Option<String>,
    #[serde(rename = "imageDataUrl")]
    pub image_data_url: Option<String>,
    pub error: Option<String>,
}

impl PhotoOpenResponse {
    pub fn err(msg: impl Into<String>) -> Self {
        Self {
            success: false,
            file_path: None,
            source_path: None,
            title: None,
            is_project: None,
            project_json: None,
            image_data_url: None,
            error: Some(msg.into()),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PhotoPickImageResponse {
    pub success: bool,
    pub title: Option<String>,
    #[serde(rename = "imageDataUrl")]
    pub image_data_url: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PhotoSaveResponse {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    pub title: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PhotoExportResponse {
    pub success: bool,
    #[serde(rename = "filePath")]
    pub file_path: Option<String>,
    pub error: Option<String>,
}
