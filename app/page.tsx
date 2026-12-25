import OrderCabinet from "@/components/OrderCabinet";
import source from "@/public/materials/order.json";
import {type Order, verifyOrder} from "@/lib/order";

export default function Page() {
  const order = source as Order;
  verifyOrder(order);
  return <OrderCabinet initialOrder={order} />;
}
