import { UiProviders } from "@/components/app/ui-providers";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <UiProviders>{children}</UiProviders>;
}
