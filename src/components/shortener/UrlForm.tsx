import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isValidUrl, isValidCustomCode, getUrlErrorMessage, getCustomCodeErrorMessage } from "@/lib/validators";
import { AlertCircle, Check, X } from "lucide-react";

interface UrlFormProps {
  onSubmitAuto: (longUrl: string) => Promise<void>;
  onSubmitCustom: (customCode: string, longUrl: string) => Promise<void>;
  isLoading: boolean;
}

/**
 * UrlForm Component
 * Tabs for auto-shorten and custom-code modes with debounced validation feedback
 * Design: Neon-accented form with inline error handling and validation icons
 * Validation triggers 1s after user stops typing to reduce computation
 */
export function UrlForm({ onSubmitAuto, onSubmitCustom, isLoading }: UrlFormProps) {
  const [autoUrl, setAutoUrl] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [autoError, setAutoError] = useState("");
  const [customError, setCustomError] = useState("");

  // Debounced validation states - only show after 1s of no typing
  const [autoUrlValid, setAutoUrlValid] = useState<boolean | null>(null);
  const [customCodeValid, setCustomCodeValid] = useState<boolean | null>(null);
  const [customUrlValid, setCustomUrlValid] = useState<boolean | null>(null);

  // Debounce timers
  const autoUrlTimer = useRef<number | null>(null);
  const customCodeTimer = useRef<number | null>(null);
  const customUrlTimer = useRef<number | null>(null);

  // Debounced validation for auto URL
  useEffect(() => {
    if (autoUrlTimer.current !== null) {
      window.clearTimeout(autoUrlTimer.current);
    }

    if (!autoUrl) {
      setAutoUrlValid(null);
      return;
    }

    autoUrlTimer.current = window.setTimeout(() => {
      setAutoUrlValid(isValidUrl(autoUrl));
    }, 1000);

    return () => {
      if (autoUrlTimer.current !== null) {
        window.clearTimeout(autoUrlTimer.current);
      }
    };
  }, [autoUrl]);

  // Debounced validation for custom code
  useEffect(() => {
    if (customCodeTimer.current !== null) {
      window.clearTimeout(customCodeTimer.current);
    }

    if (!customCode) {
      setCustomCodeValid(null);
      return;
    }

    customCodeTimer.current = window.setTimeout(() => {
      setCustomCodeValid(isValidCustomCode(customCode));
    }, 1000);

    return () => {
      if (customCodeTimer.current !== null) {
        window.clearTimeout(customCodeTimer.current);
      }
    };
  }, [customCode]);

  // Debounced validation for custom URL
  useEffect(() => {
    if (customUrlTimer.current !== null) {
      window.clearTimeout(customUrlTimer.current);
    }

    if (!customUrl) {
      setCustomUrlValid(null);
      return;
    }

    customUrlTimer.current = window.setTimeout(() => {
      setCustomUrlValid(isValidUrl(customUrl));
    }, 1000);

    return () => {
      if (customUrlTimer.current !== null) {
        window.clearTimeout(customUrlTimer.current);
      }
    };
  }, [customUrl]);

  const handleAutoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAutoError("");

    const error = getUrlErrorMessage(autoUrl);
    if (error) {
      setAutoError(error);
      return;
    }

    try {
      await onSubmitAuto(autoUrl);
      setAutoUrl("");
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : "Failed to shorten URL");
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError("");

    const urlError = getUrlErrorMessage(customUrl);
    if (urlError) {
      setCustomError(urlError);
      return;
    }

    const codeError = getCustomCodeErrorMessage(customCode);
    if (codeError) {
      setCustomError(codeError);
      return;
    }

    try {
      await onSubmitCustom(customCode, customUrl);
      setCustomCode("");
      setCustomUrl("");
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : "Failed to create custom short URL");
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 mb-8">
      <Tabs defaultValue="auto" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="auto" className="hover-tab-glow">
            Auto Shorten
          </TabsTrigger>
          <TabsTrigger value="custom" className="hover-tab-glow">
            Custom Code
          </TabsTrigger>
        </TabsList>

        {/* Auto Shorten Tab */}
        <TabsContent value="auto">
          <form onSubmit={handleAutoSubmit} className="space-y-4">
            <div>
              <div className="relative">
                <Input
                  type="url"
                  placeholder="https://example.com/very/long/url"
                  value={autoUrl}
                  onChange={(e) => {
                    setAutoUrl(e.target.value);
                    setAutoError("");
                  }}
                  disabled={isLoading}
                  className="neon-border pr-10"
                />
                {/* Debounced Validation Icon - shows after 1s of no typing */}
                {autoUrl && autoUrlValid !== null && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {autoUrlValid ? (
                      <Check className="w-5 h-5 text-green-500 animate-pulse" />
                    ) : (
                      <X className="w-5 h-5 text-destructive animate-pulse" />
                    )}
                  </div>
                )}
              </div>
              {autoError && (
                <div className="flex items-center gap-2 mt-2 text-destructive text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {autoError}
                </div>
              )}
            </div>
            <Button
              type="submit"
              disabled={isLoading || !autoUrl || autoUrlValid === false}
              className="w-full neon-glow"
            >
              {isLoading ? "Shrinking..." : "Shrink It"}
            </Button>
          </form>
        </TabsContent>

        {/* Custom Code Tab */}
        <TabsContent value="custom">
          <form onSubmit={handleCustomSubmit} className="space-y-4">
            <div>
              {/* Custom Code Input */}
              <div className="relative mb-3">
                <Input
                  type="text"
                  placeholder="Custom code (1-10 letters/numbers)"
                  value={customCode}
                  onChange={(e) => {
                    setCustomCode(e.target.value.toUpperCase());
                    setCustomError("");
                  }}
                  disabled={isLoading}
                  maxLength={10}
                  className="neon-border pr-10"
                />
                {/* Debounced Validation Icon - shows after 1s of no typing */}
                {customCode && customCodeValid !== null && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {customCodeValid ? (
                      <Check className="w-5 h-5 text-green-500 animate-pulse" />
                    ) : (
                      <X className="w-5 h-5 text-destructive animate-pulse" />
                    )}
                  </div>
                )}
              </div>

              {/* URL Input */}
              <div className="relative">
                <Input
                  type="url"
                  placeholder="https://example.com/very/long/url"
                  value={customUrl}
                  onChange={(e) => {
                    setCustomUrl(e.target.value);
                    setCustomError("");
                  }}
                  disabled={isLoading}
                  className="neon-border pr-10"
                />
                {/* Debounced Validation Icon - shows after 1s of no typing */}
                {customUrl && customUrlValid !== null && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {customUrlValid ? (
                      <Check className="w-5 h-5 text-green-500 animate-pulse" />
                    ) : (
                      <X className="w-5 h-5 text-destructive animate-pulse" />
                    )}
                  </div>
                )}
              </div>

              {customError && (
                <div className="flex items-center gap-2 mt-2 text-destructive text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {customError}
                </div>
              )}
            </div>
            <Button
              type="submit"
              disabled={
                isLoading ||
                !customCode ||
                !customUrl ||
                customCodeValid === false ||
                customUrlValid === false
              }
              className="w-full neon-glow"
            >
              {isLoading ? "Creating..." : "Create Custom"}
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
