import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export type Section = { title: string; paragraphs: string[] };
export type Example = { title: string; text: string };

export const subjectsQuery = () =>
  queryOptions({
    queryKey: ["subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("*").order("display_name");
      if (error) throw error;
      return data;
    },
  });

export const coursesQuery = () =>
  queryOptions({
    queryKey: ["courses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, slug, code, title, description, status, subjects(code, display_name, icon, color), grade_levels(code, display_name), units(id)")
        .eq("status", "published")
        .order("code");
      if (error) throw error;
      return data;
    },
  });

export const courseQuery = (slug: string) =>
  queryOptions({
    queryKey: ["course", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*, subjects(code, display_name, icon, color), grade_levels(display_name), units(id, position, title, description, topics(id, position, title, lessons(id, position, title, lesson_type, status)))")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      const units = [...data.units].sort((a, b) => a.position - b.position).map((u) => ({
        ...u,
        topics: [...u.topics].sort((a, b) => a.position - b.position).map((t) => ({
          ...t,
          lessons: [...t.lessons].sort((a, b) => a.position - b.position),
        })),
      }));
      return { ...data, units };
    },
  });

export const unitQuery = (id: string) =>
  queryOptions({
    queryKey: ["unit", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("units")
        .select("id, title, description, courses(slug, title), topics(id, position, title, description, lessons(id, title, status))")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return { ...data, topics: [...data.topics].sort((a, b) => a.position - b.position) };
    },
  });

export const topicQuery = (id: string) =>
  queryOptions({
    queryKey: ["topic", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("topics")
        .select("id, title, description, units(id, title, courses(slug, title)), lessons(id, position, title, lesson_type, summary, estimated_minutes, status)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return { ...data, lessons: [...data.lessons].sort((a, b) => a.position - b.position) };
    },
  });

export const lessonQuery = (id: string) =>
  queryOptions({
    queryKey: ["lesson", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lessons")
        .select("*, learning_resources(*), topics(id, title, lessons(id, position, title, status), units(id, title, courses(id, slug, title, subjects(display_name), grade_levels(display_name))))")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return {
        ...data,
        objectives: (data.objectives ?? []) as string[],
        sections: (data.sections ?? []) as Section[],
        examples: (data.examples ?? []) as Example[],
        learning_resources: [...data.learning_resources].sort((a, b) => a.position - b.position),
      };
    },
  });

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
