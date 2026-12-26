import { Skeleton, SkeletonCard } from "@/components";

export default function LoadingPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-background p-4 space-y-4">
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-8 w-20 rounded-pill" />
      </div>
      <SkeletonCard lines={3} />
      <SkeletonCard lines={2} />
      <SkeletonCard lines={3} />
    </div>
  );
}
