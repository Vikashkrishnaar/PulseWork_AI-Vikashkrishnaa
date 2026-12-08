import { generateText } from "ai";

const { text } = await generateText({
  model: "google/gemini-2.5-flash-lite",
  prompt:
    "Invent a completely new holiday and describe its traditions, activities, and meaning.",
});

console.log(text);
