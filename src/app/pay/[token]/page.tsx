import { UpiCheckout } from "@/components/payments/checkout";

export default async function PayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return <UpiCheckout token={token} />;
}
