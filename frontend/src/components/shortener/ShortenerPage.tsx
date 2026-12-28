import { useState, useCallback } from "react";
import { shorten, shortenCustom, deleteShort, type CreatedLink } from "@/lib/api";
import { ShrinkDemo } from "./ShrinkDemo";
import { UrlForm } from "./UrlForm";
import { ResultCard } from "./ResultCard";

// The management token stays in memory only, so deletion works for the link created in this page session.
interface Result extends CreatedLink {
  longUrl: string;
}

/**
 * ShortenerPage Component
 * Main page with demo animation, form, and result display
 * State: Lifted here, prop-drilled to children
 * Persistence: Only last created URL
 */
export function ShortenerPage() {
  const [result, setResult] = useState<Result | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleShortenAuto = useCallback(async (longUrl: string) => {
    setIsLoading(true);
    try {
      const link = await shorten(longUrl);
      setResult({ ...link, longUrl });
    } catch (err) {
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleShortenCustom = useCallback(async (customCode: string, longUrl: string) => {
    setIsLoading(true);
    try {
      const link = await shortenCustom(customCode, longUrl);
      setResult({ ...link, longUrl });
    } catch (err) {
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleDelete = useCallback(async () => {
    if (!result) return;

    setIsDeleting(true);
    try {
      await deleteShort(result.shortCode, result.managementToken);
      setResult(null);
    } catch (err) {
      throw err;
    } finally {
      setIsDeleting(false);
    }
  }, [result]);

  return (
    <main className="flex-1 py-12">
      {/* Hero Section */}
      <div className="max-w-2xl mx-auto px-4 text-center mb-12">
        <h1 className="text-5xl md:text-6xl font-bold text-primary mb-4">
          Shrink URLs
        </h1>
        <p className="text-lg text-foreground/70">
          Paste long. Get short. Copy. Done.
        </p>
      </div>

      {/* Demo Animation */}
      <ShrinkDemo />

      {/* Form */}
      <UrlForm
        onSubmitAuto={handleShortenAuto}
        onSubmitCustom={handleShortenCustom}
        isLoading={isLoading}
      />

      {/* Result Card */}
      {result && (
        <ResultCard
          shortUrl={result.shortUrl}
          longUrl={result.longUrl}
          onDelete={handleDelete}
          isDeleting={isDeleting}
        />
      )}
    </main>
  );
}
