// Public folder assets need the same prefix as the GitHub Pages build.
export function asset(path: `/${string}`): string {
  return (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + path;
}
