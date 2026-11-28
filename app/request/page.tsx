"use client";

import { useRoleGuard } from "../../lib/auth-client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fetchJson, type ProjectRow } from "@/lib/project-ui";

// Budget ranges in NGN (major units).
const BUDGETS: Record<string, { budgetMin: number; budgetMax?: number }> = {
  "100k-200k": { budgetMin: 100_000, budgetMax: 200_000 },
  "200k-400k": { budgetMin: 200_000, budgetMax: 400_000 },
  "400k-plus": { budgetMin: 400_000 },
};

export default function RequestPage() {
  const { session } = useRoleGuard("customer");
  const router = useRouter();
  const [garmentType, setGarmentType] = useState("");
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!session) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const { project } = await fetchJson<{ project: ProjectRow }>("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          garmentType,
          occasion,
          deadline: deadline || undefined,
          description: notes,
          ...(BUDGETS[budget] ?? {}),
        }),
      });
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your request.");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">
      <div>
        <p className="micro">New request</p>
        <h1 className="serif text-3xl text-wine-900 mt-1">Tell us about your piece</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-card border border-line rounded-lg p-6 space-y-5">
        <div>
          <label className="block text-xs tracking-wider uppercase text-muted mb-1">Garment type</label>
          <select value={garmentType} onChange={(e) => setGarmentType(e.target.value)} className="w-full border border-line rounded-sm p-3" required>
            <option value="">Select…</option>
            <option value="evening-dress">Evening dress</option>
            <option value="tailored-suit">Tailored suit</option>
            <option value="cocktail-dress">Cocktail dress</option>
            <option value="bridal-gown">Bridal gown</option>
          </select>
        </div>

        <div>
          <label className="block text-xs tracking-wider uppercase text-muted mb-1">Occasion</label>
          <input type="text" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="e.g. December wedding" className="w-full border border-line rounded-sm p-3" required />
        </div>

        <div>
          <label className="block text-xs tracking-wider uppercase text-muted mb-1">Budget range</label>
          <select value={budget} onChange={(e) => setBudget(e.target.value)} className="w-full border border-line rounded-sm p-3">
            <option value="">Select…</option>
            <option value="100k-200k">₦100k – ₦200k</option>
            <option value="200k-400k">₦200k – ₦400k</option>
            <option value="400k-plus">₦400k+</option>
          </select>
        </div>

        <div>
          <label className="block text-xs tracking-wider uppercase text-muted mb-1">Needed by</label>
          <input type="date" min={new Date().toISOString().slice(0, 10)} value={deadline} onChange={(e) => setDeadline(e.target.value)} className="w-full border border-line rounded-sm p-3" required />
        </div>

        <div>
          <label className="block text-xs tracking-wider uppercase text-muted mb-1">Design notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Colours, neckline, references…" className="w-full border border-line rounded-sm p-3" required />
        </div>

        <p className="text-xs text-muted">You can share reference images with the studio in your project chat.</p>

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}

        <button type="submit" disabled={submitting} className="bg-wine text-card w-full py-3 rounded-sm font-bold text-sm disabled:opacity-50 hover:bg-wine-900 transition">
          {submitting ? "Sending…" : "Send request"}
        </button>
      </form>
    </div>
  );
}
