"use client";
import { useState, useRef, useCallback, useEffect } from "react";

type Stage = "idle" | "uploading" | "processing" | "done" | "error";

interface Progress {
  current: number;
  total: number;
  message: string;
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [script, setScript] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const reset = () => {
    setStage("idle");
    setPreview(null);
    setJobId(null);
    setProgress(null);
    setError(null);
    setVideoUrl(null);
    setScript(null);
    if (pollRef.current) clearInterval(pollRef.current);
  };

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const startPipeline = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file && !preview) return;

    setStage("uploading");
    setError(null);

    try {
      const form = new FormData();
      if (file) {
        form.append("image", file);
      } else if (preview) {
        form.append("imageUrl", preview);
      }
      form.append("description", "a funny office or home prank moment, someone startled or laughing");

      const res = await fetch("/api/pipeline", { method: "POST", body: form });
      if (!res.ok) {
        const txt = await res.text().catch(() => "Unknown error");
        throw new Error(txt);
      }
      const data = await res.json();
      setJobId(data.jobId);
      setStage("processing");
    } catch (e: any) {
      setError(e.message);
      setStage("error");
    }
  };

  // Poll for job progress
  useEffect(() => {
    if (!jobId || stage !== "processing") return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/pipeline?jobId=${jobId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.progress) setProgress(data.progress);
        if (data.script) setScript(data.script);
        if (data.status === "complete") {
          setStage("done");
          setVideoUrl(data.finalVideoUrl);
          clearInterval(pollRef.current!);
        }
        if (data.status === "failed") {
          setStage("error");
          setError(data.error || "Pipeline failed");
          clearInterval(pollRef.current!);
        }
      } catch {}
    }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [jobId, stage]);

  return (
    <div className="container">
      <header style={{ textAlign: "center", marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.5rem" }}>
          🎬 Pranko Video Pipeline
        </h1>
        <p style={{ color: "#888", fontSize: "0.9rem" }}>
          Upload an image → Get a 20-second viral TikTok prank video
        </p>
      </header>

      {error && (
        <div className="card" style={{ marginBottom: "1rem", borderColor: "#dc2626", background: "#1f0f0f" }}>
          <p style={{ color: "#fca5a5", fontSize: "0.875rem" }}>❌ {error}</p>
        </div>
      )}

      {/* Upload Stage */}
      {(stage === "idle" || stage === "error") && (
        <div className="card">
          <div
            className="upload-zone"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("dragover"); }}
            onDragLeave={(e) => e.currentTarget.classList.remove("dragover")}
            onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove("dragover"); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
            >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
            {preview ? (
              <img src={preview} alt="Preview" className="preview-img" />
            ) : (
              <>
                <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>📸</div>
                <p style={{ fontSize: "1rem", fontWeight: 600, color: "#ccc" }}>
                  Click or drag an image here
                </p>
                <p>JPG, PNG — anything works</p>
              </>
            )}
          </div>

          {preview && (
            <div style={{ textAlign: "center", marginTop: "1rem" }}>
              <button
                className="btn btn-primary"
                onClick={startPipeline}
                style={{ width: "100%", justifyContent: "center", fontSize: "1.1rem", padding: "1rem" }}
              >
                🚀 Generate Pranko Video
              </button>
              <button
                className="btn"
                onClick={reset}
                style={{ marginTop: "0.5rem", width: "100%", background: "transparent", color: "#888", fontSize: "0.85rem" }}
              >
                Cancel / Choose different image
              </button>
            </div>
          )}
        </div>
      )}

      {/* Processing Stage */}
      {(stage === "uploading" || stage === "processing") && (
        <div className="card" style={{ textAlign: "center" }}>
          <div className="spinner" style={{ margin: "0 auto 1.5rem" }} />
          <h2 style={{ marginBottom: "0.5rem" }}>{stage === "uploading" ? "Uploading..." : "Creating your video..."}</h2>

          {progress && (
            <div style={{ marginBottom: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "#888", marginBottom: "0.25rem" }}>
                <span>{progress.message}</span>
                <span>{progress.current}/{progress.total}</span>
              </div>
              <progress value={progress.current} max={progress.total} />
            </div>
          )}

          {script && (
            <div style={{ background: "#111", borderRadius: "0.5rem", padding: "1rem", marginTop: "1rem", textAlign: "left" }}>
              <p style={{ fontSize: "0.75rem", color: "#666", marginBottom: "0.25rem" }}>📝 SCRIPT</p>
              <p style={{ fontSize: "0.9rem", color: "#ccc", lineHeight: 1.5 }}>{script}</p>
            </div>
          )}

          <p style={{ color: "#555", fontSize: "0.75rem", marginTop: "1.5rem" }}>
            Generating script → Grok clip → Animation → Voiceover → Final video
          </p>
        </div>
      )}

      {/* Done Stage */}
      {stage === "done" && videoUrl && (
        <div className="card" style={{ textAlign: "center" }}>
          <div className="success-icon">✅</div>
          <h2 style={{ marginBottom: "0.5rem" }}>Your Video is Ready!</h2>
          <p style={{ color: "#888", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
            20-second TikTok-ready clip for pranko.xyz
          </p>

          <video
            src={videoUrl}
            controls
            autoPlay
            muted
            playsInline
            style={{ width: "100%", borderRadius: "0.75rem", marginBottom: "1rem" }}
          />

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
            <a
              href={videoUrl}
              download="pranko-tiktok.mp4"
              className="btn btn-success"
              style={{ flex: 1, minWidth: "160px", justifyContent: "center" }}
            >
              ⬇️ Download MP4
            </a>
            <button
              className="btn btn-primary"
              onClick={reset}
              style={{ flex: 1, minWidth: "160px", justifyContent: "center" }}
            >
              🔄 Make Another
            </button>
          </div>

          {script && (
            <div style={{ background: "#111", borderRadius: "0.5rem", padding: "1rem", marginTop: "1rem", textAlign: "left" }}>
              <p style={{ fontSize: "0.75rem", color: "#666", marginBottom: "0.25rem" }}>📝 FINAL SCRIPT</p>
              <p style={{ fontSize: "0.9rem", color: "#ccc", lineHeight: 1.5 }}>{script}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}