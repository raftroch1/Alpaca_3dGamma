
/**
 * Loading spinner component
 */

'use client';

export function LoadingSpinner() {
  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      <p className="text-white font-medium">Loading gamma surface...</p>
    </div>
  );
}
