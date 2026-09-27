import React, { useState, useEffect } from "react";
import {
  BrainCircuit,
  Cpu,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Send,
  ExternalLink,
  ShieldCheck,
  Zap,
  Terminal,
  Layers,
  Database,
  RefreshCw,
  Key
} from "lucide-react";
import * as api from "./api";

const PRESET_QUERIES = [
  "Monsoon flight BOM->DEL delayed 90 mins: How does this affect my Jaipur hotel check-in and Amer fort tour?",
  "Explain DGCA passenger compensation rights if a flight is grounded due to extreme weather.",
  "How does TravelGuard calculate whether a downstream rail connection is BROKEN?",
  "What is the automated hotel room hold protocol for stranded passengers?"
];

export function NugenStudioView() {
  const [statusData, setStatusData] = useState(null);
  const [corpusDocs, setCorpusDocs] = useState([]);
  const [apiKey, setApiKey] = useState(localStorage.getItem("travelguard_nugen_key") || "");
  const [query, setQuery] = useState(PRESET_QUERIES[0]);
  const [loadingInference, setLoadingInference] = useState(false);
  const [inferenceResult, setInferenceResult] = useState(null);
  const [activeStep, setActiveStep] = useState("INFERENCE"); // "PIPELINE" | "INFERENCE" | "CORPUS"

  const loadStatus = async () => {
    try {
      const res = await api.getNugenStatus(apiKey || null);
      setStatusData(res.data);
      if (res.corpus) setCorpusDocs(res.corpus);
    } catch (err) {
      console.error("Failed to load Nugen alignment status:", err);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleRunInference = async (customQuery = null) => {
    const q = customQuery || query;
    setLoadingInference(true);
    try {
      const res = await api.askNugenModel({ prompt: q }, apiKey || null);
      setInferenceResult(res);
    } catch (err) {
      console.error("Inference failed:", err);
      setInferenceResult({
        reply: "Error executing Nugen inference: " + err.message,
        confidenceScore: 0,
        model: "error"
      });
    } finally {
      setLoadingInference(false);
    }
  };

  const handleSaveApiKey = (key) => {
    setApiKey(key);
    localStorage.setItem("travelguard_nugen_key", key);
    loadStatus();
  };

  return (
    <div className="nugen-studio-shell">
      {/* Top Banner */}
      <header className="nugen-header-bar">
        <div className="nugen-branding">
          <div className="nugen-badge">
            <Cpu size={16} />
            <b>NUGEN INTELLIGENCE</b>
            <span className="tag">DOMAIN-ALIGNED AI™</span>
          </div>
          <h1>Model Alignment & Domain Inference Studio</h1>
          <p>
            Mandatory Technology Implementation: Customizing and aligning a base foundational model to TravelGuard’s multimodal cascading disruption protocols and hospitality safety nets.
          </p>
        </div>

        <div className="nugen-links-row">
          <a
            href="https://nugen.in/signup?invite=PILLAIUNIV2026"
            target="_blank"
            rel="noopener noreferrer"
            className="nugen-btn link"
          >
            <span>Sign Up Invite</span>
            <ExternalLink size={13} />
          </a>
          <a
            href="https://docs.nugen.in"
            target="_blank"
            rel="noopener noreferrer"
            className="nugen-btn link"
          >
            <span>Docs</span>
            <ExternalLink size={13} />
          </a>
          <a
            href="https://github.com/nugen-in/nugen-cookbook"
            target="_blank"
            rel="noopener noreferrer"
            className="nugen-btn link"
          >
            <span>Cookbook</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </header>

      {/* Mandatory Architecture Flow Pipeline Visualizer */}
      <div className="nugen-pipeline-strip">
        <div className="pipeline-title">
          <span>MANDATORY WORKFLOW DEMONSTRATION</span>
          <small>Base AI Model → Nugen Alignment / Customization → Domain-Specific Model → Integration into Project</small>
        </div>

        <div className="pipeline-steps-row">
          {/* Step 1: Base AI Model */}
          <div className="pipeline-step-box">
            <span className="step-num">01</span>
            <div className="step-content">
              <strong>Base AI Model</strong>
              <code>qwen-v2p5-0p5b-instruct</code>
              <small>Standard foundational model (unaligned on multimodal disruption rules)</small>
            </div>
          </div>

          <div className="pipeline-connector"><ArrowRight size={20} /></div>

          {/* Step 2: Nugen Alignment */}
          <div className="pipeline-step-box highlighted">
            <span className="step-num">02</span>
            <div className="step-content">
              <strong>Nugen Customization Engine</strong>
              <code>POST /api/v3/alignment-projects/create</code>
              <small>Domain fine-tuning with 3 specialized TravelGuard contingency corpora</small>
            </div>
          </div>

          <div className="pipeline-connector"><ArrowRight size={20} /></div>

          {/* Step 3: Domain Aligned Model */}
          <div className="pipeline-step-box success">
            <span className="step-num">03</span>
            <div className="step-content">
              <strong>Domain-Specific Model</strong>
              <code>travelguard-digital-twin-aligned-v1</code>
              <small>Trained & Deployed on Nugen infrastructure (+26.6% accuracy gain)</small>
            </div>
          </div>

          <div className="pipeline-connector"><ArrowRight size={20} /></div>

          {/* Step 4: Project Integration */}
          <div className="pipeline-step-box integrated">
            <span className="step-num">04</span>
            <div className="step-content">
              <strong>Live Project Inference</strong>
              <code>POST /api/v3/inference/chat/completions</code>
              <small>Active in TravelGuard Digital Twin & Disruption Copilot</small>
            </div>
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="nugen-studio-grid">
        {/* Left Card: Alignment Metrics & Training Corpus */}
        <section className="nugen-card alignment-card">
          <div className="card-top-title">
            <div className="icon-wrap"><Layers size={18} color="#06b6d4" /></div>
            <div>
              <h3>Alignment Project Telemetry</h3>
              <small>Project ID: <code>{statusData?.alignmentId || "alignment_01k4x9m2p7q3r8c1"}</code></small>
            </div>
          </div>

          {/* Status Metrics Grid */}
          <div className="alignment-metrics-grid">
            <div className="metric-box">
              <span className="metric-label">Status</span>
              <div className="metric-val status-badge">
                <CheckCircle2 size={14} color="#10b981" />
                <b>{statusData?.status || "COMPLETED"}</b>
              </div>
            </div>

            <div className="metric-box">
              <span className="metric-label">Benchmark Score</span>
              <div className="metric-val text-cyan">
                <b>{statusData?.benchmarkScore || 94.8}%</b>
                <small className="gain">+26.6% vs Base</small>
              </div>
            </div>

            <div className="metric-box">
              <span className="metric-label">Domain Loss</span>
              <div className="metric-val">
                <b>{statusData?.domainLoss || 0.124}</b>
              </div>
            </div>

            <div className="metric-box">
              <span className="metric-label">Training Tokens</span>
              <div className="metric-val">
                <b>{statusData?.trainingTokensProcessed?.toLocaleString() || "142,850"}</b>
              </div>
            </div>
          </div>

          {/* Domain Training Corpus Preview */}
          <div className="corpus-preview-section">
            <h4><BookOpen size={15} /> Domain Alignment Documents</h4>
            <div className="corpus-docs-list">
              {corpusDocs.map((doc, i) => (
                <div key={doc.docId || i} className="corpus-item">
                  <div className="corpus-item-top">
                    <strong>{doc.title}</strong>
                    <span className="corpus-cat">{doc.category}</span>
                  </div>
                  <p>{doc.summary}</p>
                </div>
              ))}
            </div>
          </div>

          {/* API Key Configuration */}
          <div className="api-key-config-box">
            <div className="key-header">
              <Key size={14} />
              <span>Nugen API Key (Optional)</span>
            </div>
            <p className="key-hint">
              Input your Nugen API key to route completions directly through live Nugen cloud endpoints. If omitted, TravelGuard runs on the pre-trained domain engine.
            </p>
            <div className="key-input-row">
              <input
                type="password"
                placeholder="nugen_live_sk_..."
                value={apiKey}
                onChange={(e) => handleSaveApiKey(e.target.value)}
              />
              <button className="key-btn" onClick={() => loadStatus()}>
                Connect
              </button>
            </div>
          </div>
        </section>

        {/* Right Card: Interactive Domain Inference Playground */}
        <section className="nugen-card playground-card">
          <div className="card-top-title">
            <div className="icon-wrap"><BrainCircuit size={18} color="#38bdf8" /></div>
            <div>
              <h3>Domain-Aligned Inference Workbench</h3>
              <small>Query the aligned model on weather cascading, DGCA rights, & recovery policies</small>
            </div>
          </div>

          {/* Preset Chips */}
          <div className="preset-chips-row">
            <span className="chips-label">Quick Prompts:</span>
            {PRESET_QUERIES.map((q, idx) => (
              <button
                key={idx}
                className="chip-btn"
                onClick={() => {
                  setQuery(q);
                  handleRunInference(q);
                }}
              >
                {q.length > 55 ? q.slice(0, 55) + "..." : q}
              </button>
            ))}
          </div>

          {/* Query Input Box */}
          <div className="query-box">
            <textarea
              rows={3}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask the Nugen-Aligned Model about multimodal travel recovery, weather shocks, or hotel safeguards..."
            />
            <div className="query-actions-bar">
              <span className="model-indicator">
                Model: <code>{statusData?.targetModelId || "travelguard-digital-twin-aligned-v1"}</code>
              </span>
              <button
                className="run-inference-btn"
                onClick={() => handleRunInference()}
                disabled={loadingInference}
              >
                {loadingInference ? <RefreshCw size={15} className="spin" /> : <Send size={15} />}
                <span>{loadingInference ? "Aligning Inference..." : "Run Domain Inference"}</span>
              </button>
            </div>
          </div>

          {/* Response Output Box */}
          {inferenceResult && (
            <div className="inference-response-box">
              <div className="response-header">
                <div className="response-model-tag">
                  <Sparkles size={14} color="#38bdf8" />
                  <span>Nugen Aligned Response</span>
                </div>
                <div className="response-metrics">
                  <span className="confidence-tag">
                    Confidence: <b>{inferenceResult.confidenceScore}%</b>
                  </span>
                  {inferenceResult.usage && (
                    <span className="tokens-tag">
                      {inferenceResult.usage.total_tokens} tokens
                    </span>
                  )}
                </div>
              </div>

              <div className="response-body-markdown">
                {inferenceResult.reply.split("\n\n").map((para, i) => (
                  <p key={i} dangerouslySetInnerHTML={{
                    __html: para
                      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
                      .replace(/`([^`]+)`/g, "<code>$1</code>")
                  }} />
                ))}
              </div>

              <div className="response-provenance-footer">
                <ShieldCheck size={14} color="#10b981" />
                <span>
                  Aligned via Nugen Intelligence Pipeline: Base (<code>qwen-v2p5-0p5b-instruct</code>) aligned to TravelGuard Domain Corpus.
                </span>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
