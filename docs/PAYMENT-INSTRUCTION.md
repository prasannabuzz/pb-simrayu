# eSewa and Khalti Sandbox Payment Credentials

## 1. eSewa Sandbox Credentials (ePay v2)

eSewa provides fixed public sandbox merchant credentials that can be used directly without registering a separate test merchant account.

**Reference:**
- [eSewa Official Test Credentials](https://developer.esewa.com.np/pages/Test-credentials)
- [eSewa Integration Guide](https://manoj-neupane.com.np/blog/esewa-payment-integration-laravel-12-complete-guide)

| Parameter | Sandbox Value | Notes |
|---|---|---|
| Product Code | `EPAYTEST` | Used as `product_code` in the payment form and status check. |
| Secret Key | `8gBm/:&EnhH.1/q` | Used to sign `total_amount`, `transaction_uuid`, and `product_code` via HMAC-SHA256. |
| Test eSewa IDs | `9711111111`, `9711111112`, `9711111113` | Enter on the checkout page. Legacy IDs `9806800001–9806800005` may also work in some flows. |
| Password | `Nepal@123` or `Test@123` | `Test@123` is listed in current eSewa documentation; try `Nepal@123` if rejected. |
| MPIN / Token | `1122` / `123456` | Use `123456` for web checkout OTP/token. `1122` is for app testing. |
| Payment Form URL | `https://rc-epay.esewa.com.np/api/epay/main/v2/form` | Accepts POST form submissions in NPR. |
| Status Check URL | `https://rc-epay.esewa.com.np/api/epay/transaction/status/` | Accepts GET requests with `product_code`, `total_amount`, and `transaction_uuid`. |

### Environment Variables

```env
ESEWA_PRODUCT_CODE=EPAYTEST
ESEWA_SECRET_KEY=8gBm/:&EnhH.1/q
ESEWA_PAYMENT_URL=https://rc-epay.esewa.com.np/api/epay/main/v2/form
ESEWA_STATUS_URL=https://rc-epay.esewa.com.np/api/epay/transaction/status/
ESEWA_ENV=sandbox
```

---

## 2. Khalti Sandbox Credentials (ePayment KPG-2)

Unlike eSewa, Khalti does not provide a universal merchant secret key. You must generate your own sandbox credentials through the Khalti Sandbox Merchant Portal.

**Reference:**
- [Khalti Developer Documentation](https://docs.khalti.com/getting-started/)
- [Khalti Sandbox Merchant Portal](https://test-admin.khalti.com/)
- [Khalti Test Credentials Guide](https://paybridgenp.com/blog/khalti-test-credentials)

### Setup Instructions

1. Visit https://test-admin.khalti.com/.
2. Register using a mobile number.
3. Verify the account using OTP `987654`.
4. Access the merchant dashboard.
5. Generate or retrieve your sandbox API credentials.
6. Copy the `live_secret_key` and configure it in your backend environment variables.

### Sandbox Parameters

| Parameter | Sandbox Value | Notes |
|---|---|---|
| Secret Key | Generated from `test-admin.khalti.com` | Use your own sandbox `live_secret_key`. |
| Authorization Header | `Authorization: Key <your_secret_key>` | Must be sent in server-side API requests. Use `Key`, not `Bearer`. |
| Test Khalti IDs | `9800000000` through `9800000005` | Use these numbers on the test payment page. |
| Test MPIN | `1111` | Enter for wallet authentication. |
| Test OTP | `987654` | Enter for OTP verification. |
| Initiate URL | `https://dev.khalti.com/api/v2/epayment/initiate/` | Accepts POST JSON. Amount must be in paisa. |
| Lookup URL | `https://dev.khalti.com/api/v2/epayment/lookup/` | Accepts POST JSON with `pidx` to verify payment status. |

### Environment Variables

```env
KHALTI_SECRET_KEY=your_generated_sandbox_live_secret_key
KHALTI_INITIATE_URL=https://dev.khalti.com/api/v2/epayment/initiate/
KHALTI_LOOKUP_URL=https://dev.khalti.com/api/v2/epayment/lookup/
KHALTI_ENV=sandbox
```

**Important:** Keep a secure copy of your generated sandbox secret key. The test merchant portal may occasionally experience timeouts.

---

## 3. Common Sandbox Testing Considerations

### 3.1 Currency Unit Differences

The two gateways use different currency units.

| Gateway | Required Amount | Example for NPR 100 |
|---|---|---|
| eSewa | Rupees (NPR) | `100` or `100.00` |
| Khalti | Paisa | `10000` |

Always convert the amount correctly before initiating a payment.

```javascript
// eSewa
const esewaAmount = 100;

// Khalti
const khaltiAmount = 100 * 100; // 10,000 paisa
```

### 3.2 Khalti Sandbox Payment Methods

- Khalti Wallet is available for sandbox testing.
- E-banking and debit/credit card options may be disabled in the sandbox environment.
- Select Khalti Wallet when testing the checkout flow.

### 3.3 Shared Test Wallets

Both platforms provide dummy wallet accounts for simulating customer checkouts.

- Use the provided test mobile numbers.
- Use the corresponding test MPIN and OTP.
- If a shared wallet encounters balance-related issues, try another available test account.

---

## 4. Payment Integration Recommendations

For the backend implementation:

1. Keep payment gateway credentials in environment variables.
2. Never expose secret keys in frontend applications.
3. Implement payment initiation on the backend.
4. Verify payment status through the gateway's server-side API.
5. Do not mark an order as paid based solely on the frontend success callback or redirect.
6. Store gateway transaction IDs and payment references in the database.
7. Implement idempotency to prevent duplicate payment processing.
8. Maintain separate sandbox and production configurations.
9. Log payment initiation, verification, success, failure, and refund events.
10. Ensure the amount and currency match the original order before confirming payment.

**Important:** These credentials are for sandbox testing only. Verify the latest credentials and integration requirements against the official gateway documentation before implementation and production deployment.