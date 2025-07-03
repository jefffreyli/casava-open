import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface KeywordFilterProps {
  keywords: string;
  onChange: (keywords: string) => void;
}

export function KeywordFilter({ keywords, onChange }: KeywordFilterProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  // Common keywords to offer as quick selections
  const suggestedKeywords = [
    "furnished",
    "laundry",
    "gym",
    "parking",
    "pets",
    "balcony",
  ];

  const handleKeywordClick = (keyword: string) => {
    // Add the keyword if it's not already in the input
    if (!keywords.toLowerCase().includes(keyword.toLowerCase())) {
      const newKeywords = keywords ? `${keywords}, ${keyword}` : keyword;
      onChange(newKeywords);
    }
  };

  return (
    <div className="space-y-2 bg-muted/5 p-3 rounded-md border">
      <Label
        htmlFor="keywords"
        className="text-xs font-medium text-primary flex justify-between"
      >
        Keywords
        <span className="text-xs text-muted-foreground">Click to add</span>
      </Label>

      <div className="relative mb-2">
        <Input
          id="keywords"
          type="text"
          value={keywords}
          onChange={handleChange}
          placeholder="e.g., furnished, gym, pets"
          className="border h-8 text-xs"
        />
        {keywords && (
          <button
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary h-4 w-4 flex items-center justify-center"
            onClick={() => onChange("")}
            aria-label="Clear keywords"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {suggestedKeywords.map((keyword) => (
          <Badge
            key={keyword}
            variant={
              keywords.toLowerCase().includes(keyword.toLowerCase())
                ? "default"
                : "outline"
            }
            className="cursor-pointer transition-colors text-xs h-5 px-2"
            onClick={() => handleKeywordClick(keyword)}
          >
            {keyword}
          </Badge>
        ))}
      </div>
    </div>
  );
}
