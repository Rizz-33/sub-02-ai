import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Search, Send } from "lucide-react";
import { useState } from "react";

interface ChatInputProps {
  onSend: (message: string, useWebSearch: boolean) => void;
  disabled: boolean;
}

export const ChatInput = ({ onSend, disabled }: ChatInputProps) => {
  const [message, setMessage] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !disabled) {
      onSend(message.trim(), useWebSearch);
      setMessage("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="flex items-center gap-2 px-1">
        <Switch
          id="web-search"
          checked={useWebSearch}
          onCheckedChange={setUseWebSearch}
          disabled={disabled}
        />
        <Label
          htmlFor="web-search"
          className="text-sm text-muted-foreground flex items-center gap-1 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          Search the web
        </Label>
      </div>

      <div className="flex gap-2">
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about skin, body, or hair care..."
          className="resize-none min-h-[60px] bg-background border-border focus:border-primary transition-colors"
          disabled={disabled}
        />
        <Button
          type="submit"
          size="icon"
          disabled={disabled || !message.trim()}
          className="h-[60px] w-[60px] shrink-0 bg-gradient-to-br from-primary to-accent hover:opacity-90 transition-opacity"
        >
          <Send className="w-5 h-5" />
        </Button>
      </div>
    </form>
  );
};
