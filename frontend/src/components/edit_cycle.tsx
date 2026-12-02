import { useState } from "react";
import { useAuth } from "@/lib/auth-context";

export type Cycle = {
    start_date:string;
    end_date:string;
    is_current?:boolean;
    is_predicted?:boolean;
    late_start?: string | null;
    late_end?: string | null;
}
const pad = (n: number) => String(n).padStart(2, '0');
const localYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shiftDay = (day: string, delta: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return localYmd(d);
};
export function expandRange(start: string, end: string): string[] {
  const days: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (d <= last) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}
export function useCycleEdit(cycles: Cycle[], backendUrl: string, onSaved: (cycles: Cycle[]) => void) {
    const { userId }= useAuth(); 
    const [editMode, setEditMode] = useState(false);
    const [draft, setDraft] = useState<Set<string>>(new Set());
    const [isSaving, setIsSaving] = useState(false);

    const startEditing = () => {
        const today = localYmd(new Date());
        const cutoff = shiftDay(today, -10);
        const recent = cycles
            .filter((c) => !c.is_predicted && c.end_date >= cutoff)
            .sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
        const isLate = cycles.some((c) => c.late_start);

        if (recent) setDraft(new Set(expandRange(recent.start_date, recent.end_date)));
        else if (isLate) setDraft(new Set([today]));
        else setDraft(new Set());
        setEditMode(true);
    };
    const toggleDay = (day: string) => {
        setDraft((prev) => {
            const next = new Set(prev);
            if (next.has(day)) next.delete(day);
            else next.add(day);
            return next;
        });
    };
    const cancel = () => setEditMode(false);
    const saveDates = async (dates: string[]) => {
        if (dates.length === 0 || !userId) return;
        setIsSaving(true);
        try {
            const res = await fetch(`${backendUrl}/current-cycle`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
            body: JSON.stringify({ dates }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json: { cycles?: Cycle[] } = await res.json();
            if (!Array.isArray(json.cycles)) throw new Error('Backend response must contain a cycles array.');
            onSaved(json.cycles);
            setEditMode(false);
        } catch (error) {
            console.error('Error saving cycle:', error);
        } finally {
            setIsSaving(false);
        }
    };

    const save = () => saveDates([...draft]);
    const logToday = () => saveDates([localYmd(new Date())]);

    return { editMode, draft, isSaving, startEditing, toggleDay, cancel, save, logToday };
}
