use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeNode {
    pub id: String,
    pub kind: String,
    pub x: f64,
    pub y: f64,
    #[serde(default)]
    pub config: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeEdge {
    pub id: String,
    #[serde(rename = "fromNode")]
    pub from_node: String,
    #[serde(rename = "toNode")]
    pub to_node: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeDefinition {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub nodes: Vec<RecipeNode>,
    #[serde(default)]
    pub edges: Vec<RecipeEdge>,
    #[serde(rename = "nextCounter", default = "default_counter")]
    pub next_counter: u32,
    #[serde(rename = "runCount", default)]
    pub run_count: u32,
    #[serde(rename = "createdAt", default)]
    pub created_at: u64,
    #[serde(rename = "updatedAt", default)]
    pub updated_at: u64,
}

fn default_counter() -> u32 {
    1
}

#[derive(Debug, Clone, Serialize)]
pub struct RecipeProgressEvent {
    #[serde(rename = "runId")]
    pub run_id: String,
    #[serde(rename = "nodeId")]
    pub node_id: String,
    pub status: String,
    pub detail: String,
    #[serde(rename = "itemIndex")]
    pub item_index: usize,
    #[serde(rename = "itemTotal")]
    pub item_total: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub percent: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecipeRunOutput {
    #[serde(rename = "filePath")]
    pub file_path: String,
    #[serde(rename = "fileName")]
    pub file_name: String,
    pub tool: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    #[serde(rename = "exportedPath", skip_serializing_if = "Option::is_none")]
    pub exported_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecipeRunResult {
    pub success: bool,
    pub outputs: Vec<RecipeRunOutput>,
    #[serde(rename = "nextCounter")]
    pub next_counter: u32,
    #[serde(default)]
    pub canceled: bool,
    pub error: Option<String>,
}
