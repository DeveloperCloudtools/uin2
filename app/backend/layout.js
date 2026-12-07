import Providers from "../providers";

export default function BackendLayout({ children }) {
  return (
    <div className="fixed inset-0 overflow-hidden bg-gray-50">
      <Providers>{children}</Providers>
    </div>
  );
}