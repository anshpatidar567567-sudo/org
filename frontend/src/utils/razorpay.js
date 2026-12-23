let razorpayScriptPromise;

export function loadRazorpayScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser environment required."));
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error("Unable to load Razorpay checkout. Please check your internet connection."));
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}
