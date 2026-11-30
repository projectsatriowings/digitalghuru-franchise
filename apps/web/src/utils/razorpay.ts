/**
 * Utility to reliably load and initialize the Razorpay Checkout SDK
 */
export const loadRazorpaySDK = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // If Razorpay SDK is already loaded globally, resolve immediately
    if (typeof (window as any).Razorpay !== 'undefined') {
      return resolve(true);
    }

    // Check if script tag is already in DOM
    const existingScript = document.getElementById('razorpay-checkout-sdk');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true));
      existingScript.addEventListener('error', () => resolve(false));
      return;
    }

    // Dynamically inject script
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-sdk';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      resolve(typeof (window as any).Razorpay !== 'undefined');
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};
