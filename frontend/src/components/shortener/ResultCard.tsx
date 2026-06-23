import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, ExternalLink, Trash2, Check } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ResultCardProps {
  shortUrl: string;
  longUrl: string;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
}

/**
 * ResultCard Component
 * Displays shortened URL with copy, open, and delete actions
 * Design: Neon-bordered card with glow effects
 */
export function ResultCard({
  shortUrl,
  longUrl,
  onDelete,
  isDeleting = false,
}: ResultCardProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      toast.success(
        <div className="flex items-center gap-2">
          <Check className="w-5 h-5 text-green-500" />
          <span>Copied to clipboard!</span>
        </div>,
        {
          description: shortUrl,
          duration: 2000,
        }
      );
    } catch {
      toast.error("Failed to copy URL");
    }
  };

  const handleOpen = () => {
    window.open(shortUrl, "_blank", "noopener");
  };

  const handleDelete = async () => {
    try {
      await onDelete();
      setShowDeleteDialog(false);
      toast.success("Short URL deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete URL");
    }
  };

  return (
    <>
      <div className="max-w-2xl mx-auto px-4 mb-8">
        <div className="bg-card/50 backdrop-blur-sm border border-primary/30 rounded-lg p-6 neon-border">
          {/* Result Header */}
          <div className="mb-4">
            <p className="text-xs text-muted-foreground mb-2">Your Short URL</p>
            <p className="font-mono text-lg text-primary font-bold break-all">
              {shortUrl}
            </p>
          </div>

          {/* Divider */}
          <div className="h-px bg-border my-4" />

          {/* Original URL */}
          <div className="mb-6">
            <p className="text-xs text-muted-foreground mb-2">Original URL</p>
            <p className="text-sm text-foreground/80 break-all">{longUrl}</p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 flex-wrap">
            <Button
              onClick={handleCopy}
              variant="default"
              className="flex-1 neon-glow"
            >
              <Copy className="w-4 h-4 mr-2" />
              Copy
            </Button>
            <Button
              onClick={handleOpen}
              variant="outline"
              className="flex-1 neon-glow"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Open
            </Button>
            <Button
              onClick={() => setShowDeleteDialog(true)}
              variant="destructive"
              className="flex-1"
              disabled={isDeleting}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Short URL?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The short URL will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="bg-muted p-3 rounded text-sm font-mono text-foreground/80 break-all">
            {shortUrl}
          </div>
          <div className="flex gap-3">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
