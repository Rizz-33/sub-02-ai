import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, conversationId, useWebSearch } = await req.json();
    console.log("Chat request:", { message, conversationId, useWebSearch });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const TAVILY_API_KEY = Deno.env.get("TAVILY_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get conversation history
    const { data: messages, error: historyError } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (historyError) {
      console.error("Error fetching history:", historyError);
      throw historyError;
    }

    console.log(
      "Fetched conversation history:",
      messages?.length || 0,
      "messages"
    );

    // Perform web search if requested
    let searchContext = "";
    if (useWebSearch && TAVILY_API_KEY) {
      console.log("Performing web search...");
      try {
        const searchResponse = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            api_key: TAVILY_API_KEY,
            query: message,
            search_depth: "basic",
            max_results: 3,
          }),
        });

        const searchData = await searchResponse.json();
        console.log(
          "Search results received:",
          searchData.results?.length || 0
        );

        if (searchData.results && searchData.results.length > 0) {
          searchContext =
            "\n\nWeb Search Results:\n" +
            searchData.results
              .map((r: any) => `- ${r.title}: ${r.content}\n  Source: ${r.url}`)
              .join("\n");
        }
      } catch (searchError) {
        console.error("Web search error:", searchError);
        // Continue without search results
      }
    }

    // Build conversation context
    const conversationMessages = [
      {
        role: "system",
        content: `You are a knowledgeable and friendly skincare, body care, and hair care specialist. 
Your expertise includes:
- Skin types, conditions, and treatments
- Product recommendations and ingredients
- Hair care routines and treatments
- Body care and wellness
- Evidence-based beauty advice

Provide helpful, accurate, and personalized advice. Be conversational and empathetic.
Always prioritize safety and recommend consulting professionals for serious concerns.${searchContext}`,
      },
      ...messages.map((msg: any) => ({
        role: msg.role,
        content: msg.content,
      })),
      { role: "user", content: message },
    ];

    console.log("Calling Lovable AI...");
    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: conversationMessages,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);

      if (response.status === 429) {
        return new Response(
          JSON.stringify({
            error: "Rate limit exceeded. Please try again later.",
          }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({
            error: "AI service requires payment. Please contact support.",
          }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    console.log("AI response received, length:", aiResponse.length);

    return new Response(JSON.stringify({ response: aiResponse }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Chat error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
