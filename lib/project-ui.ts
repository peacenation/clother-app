// Shared client-side types/labels for projects.
export type ProjectStatus =
  | "awaiting_confirmation"
  | "in_progress"
  | "awaiting_approval"
  | "completed"
  | "cancelled";

export type ProjectRow = {
  id: string;
  customerId: string;
  brief: {
    garmentType: string;
    occasion: string;
    style?: string;
    description: string;
    budgetMin?: number;
    budgetMax?: number;
    deadline?: string;
  };
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  customerName: string | null;
  customerEmail: string;
};

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  awaiting_confirmation: "Awaiting confirmation",
  in_progress: "In progress",
  awaiting_approval: "Awaiting approval",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const STATUS_CLASS: Record<ProjectStatus, string> = {
  awaiting_confirmation: "bg-[#F3E8C8] text-[#7A5410]",
  in_progress: "bg-[#E3EAFB] text-[#2B4C8A]",
  awaiting_approval: "bg-[#EFE0E2] text-[#4B1F2E]",
  completed: "bg-[#DFF2E4] text-[#1E6B3A]",
  cancelled: "bg-[#EEE] text-[#666]",
};

const GARMENT_LABEL: Record<string, string> = {
  "evening-dress": "Evening dress",
  "tailored-suit": "Tailored suit",
  "cocktail-dress": "Cocktail dress",
  "bridal-gown": "Bridal gown",
};

export const projectTitle = (p: Pick<ProjectRow, "brief">) =>
  `${GARMENT_LABEL[p.brief.garmentType] ?? p.brief.garmentType} — ${p.brief.occasion}`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}
