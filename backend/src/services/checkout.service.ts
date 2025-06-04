import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
  apiVersion: "2025-05-28.basil",
});

export const createLifetimeCheckoutSession = async (userEmail: string) => {
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: "Lifetime Access",
            description: "Unlimited access to Casava for life",
          },
          unit_amount: 100, // $15 in cents
        },
        quantity: 1,
      },
    ],
    customer_email: userEmail,
    success_url: process.env.FRONTEND_LOCAL_URL + "/pricing?success=1",
    cancel_url: process.env.FRONTEND_LOCAL_URL + "/pricing?canceled=1",
  });
  return session.url;
};
