import { useState, useCallback } from "react";
import { shorten, shortenCustom, deleteShort } from "@/lib/api";
import { ShrinkDemo } from "./ShrinkDemo";
import { UrlForm } from "./UrlForm";
import { ResultCard } from "./ResultCard";

interface Result {
  shortUrl: string;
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
      const shortUrl = await shorten(longUrl);
      setResult({ shortUrl, longUrl });
    } catch (err) {
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleShortenCustom = useCallback(async (customCode: string, longUrl: string) => {
    setIsLoading(true);
    try {
      const shortUrl = await shortenCustom(customCode, longUrl);
      setResult({ shortUrl, longUrl });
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
      // Extract short code from URL
      const url = new URL(result.shortUrl);
      const shortCode = url.pathname.substring(1); // Remove leading /

      await deleteShort(shortCode);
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
