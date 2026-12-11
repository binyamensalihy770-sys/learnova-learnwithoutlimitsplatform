export const subjectTone: Record<string, string> = {
  green: "bg-chart-1",
  coral: "bg-chart-2",
  blue: "bg-chart-3",
  gold: "bg-chart-4",
};
export const toneFor = (color: string | null | undefined) => subjectTone[color ?? ""] ?? "bg-accent";
