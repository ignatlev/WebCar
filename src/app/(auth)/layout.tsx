import Image from "next/image";
import { Logo } from "@/components/layout/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <div className="relative hidden overflow-hidden bg-primary lg:block">
        <Image
          src="https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1400&q=80"
          alt="White BMW saloon parked on a city street"
          fill
          priority
          sizes="50vw"
          className="object-cover opacity-60 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-white">
          <p className="text-3xl font-bold leading-tight">Run your rental fleet from one place.</p>
          <p className="mt-3 max-w-md text-white/80">Vehicles, reservations, customers, payments and analytics: everything a modern car rental business needs.</p>
        </div>
      </div>
    </div>
  );
}
