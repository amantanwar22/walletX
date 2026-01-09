# WalletX – Transaction-Safe Digital Wallet Backend

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D%2018.0.0-green)
![MongoDB](https://img.shields.io/badge/mongodb-replica%20set-green)


**WalletX** is a high-performance, transaction-safe backend service designed for digital wallet management. It leverages **MongoDB Multi-Document Transactions** to guarantee atomicity and employs **Redis** for sub-millisecond idempotency checks, ensuring zero double-spending or duplicate processing under high concurrency.

---

## 🏗 System Architecture

The system is built on a **Model-View-Controller (MVC)** architecture, emphasizing separation of concerns and scalability.

```mermaid
graph TD
    Client[Client Request] -->|REST API| LB[Express Server]
    LB -->|Idempotency Check| Redis[(Redis Cache)]
    Redis -- Hit --> Client
    Redis -- Miss --> API[Controller Logic]
    API -->|Auth Check| JWT[JWT Middleware]
    JWT -->|Atomic Write| DB[(MongoDB)]
    
    subgraph "Atomic Transaction Scope"
        DB -->|1. Check Balance| Wallet[Wallet Collection]
        DB -->|2. Update Balance| Wallet
        DB -->|3. Insert Record| Txn[Transaction Collection]
    end
    
    Txn -->|Commit/Rollback| API
    API -->|Cache Result| Redis
    API -->|Response| Client
```

### Key Engineering Decisions

-   **Atomic Consistency**: Wallet balance updates and transaction logs are executed within a single ACID transaction. If the log fails, the balance update rolls back.
-   **Idempotency (The "Exact-Once" Guarantee)**: 
    -   Level 1: **Redis Cache** (TTL 24h) for fast short-circuiting of repeated requests.
    -   Level 2: **MongoDB Unique Constraint** on `transactionId` as the hard reliable safety net.
-   **Security**: Stateless authentication via JWT (JSON Web Tokens) with secure HTTP-only cookies.

---

## 🛠 Tech Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime** | Node.js | Non-blocking I/O for high concurrency. |
| **Framework** | Express.js | Robust REST API routing. |
| **Database** | MongoDB (Mongoose) | Schema-based NoSQL storage with ACID transactions. |
| **Caching** | Redis | Low-latency key-value store for idempotency keys. |
| **Auth** | JWT & Bcrypt | Stateless auth & password hashing. |

---

## 🚀 Getting Started

### Prerequisites
-   **Node.js**: v18+
-   **MongoDB**: Must be running as a **Replica Set** (Required for Transactions).
-   **Redis**: Standard instance.

### Installation

1.  **Clone the Repository**
    ```bash
    git clone https://github.com/yourusername/walletx.git
    cd walletx
    ```

2.  **Install Dependencies**
    ```bash
    npm install
    ```

3.  **Environment Configuration**
    Create a `.env` file in the project root:
    ```env
    PORT=3000
    MONGO_URI=mongodb://localhost:27017/walletx?replicaSet=rs0
    REDIS_URL=redis://localhost:6379
    JWT_SECRET=your_super_secure_secret_key
    JWT_EXPIRE=30d
    ```

4.  **Run the Application**
    ```bash
    # Development Mode (Hot Reload)
    npm run dev
    
    # Production Mode
    npm start
    ```

---

## 🔌 API Documentation

### Authentication (`/auth`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `POST` | `/register` | Register a new user and auto-create wallet | ❌ |
| `POST` | `/login` | Authenticate user and receive JWT | ❌ |
| `GET` | `/logout` | Invalidate session (client-side cookie clear) | ✅ |
| `GET` | `/me` | Get current user profile | ✅ |
| `PUT` | `/updatedetails` | Update name or email | ✅ |
| `PUT` | `/updatepassword` | Update account password | ✅ |
| `POST` | `/forgotpassword` | Initiate password recovery (Simulated) | ❌ |

### Wallet Operations (`/wallet`)
All wallet operations require a unique `transactionId` in the body for idempotency.

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/` | Fetch current wallet balance | ✅ |
| `POST` | `/credit` | Add funds to wallet. **Idempotent**. | ✅ |
| `POST` | `/debit` | Deduct funds from wallet. **Atomic**. | ✅ |

### Transactions (`/transactions`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/` | List all transactions (Pagination enabled) | ✅ |
| `GET` | `/summary` | Get aggregated statistics (Total Credit/Debit) | ✅ |
| `GET` | `/:id` | Get details of a specific transaction | ✅ |

---

## 🧪 Verification & Testing

We have included a comprehensive verification script to simulate a real-world usage flow.

```bash
node scripts/verify_project.js
```

**What it tests:**
1.  User Registration & Auto-Login.
2.  Initial Balance Check (Should be 0).
3.  **Credit Flow**: Adds funds and verifies balance update.
4.  **Idempotency Replay**: Sends the *exact same* credit request again. Verifies that balance **does not change** and the API returns the cached response.
5.  **Debit Flow**: Spends funds and verifies atomic consistency.
6.  **Insufficient Funds**: Attempts to overdraw and verifies transaction failure + no balance change.

---

## 📂 Project Structure

```bash
walletx/
├── src/
│   ├── config/         # Database & Redis clients
│   ├── controllers/    # Business logic (Atomic flows live here)
│   ├── middleware/     # Auth & Error handling
│   ├── models/         # Mongoose Schemas (User, Wallet, Transaction)
│   ├── routes/         # API Route definitions
│   ├── utils/          # Helper classes (ErrorResponse)
│   ├── app.js          # Express app configuration
│   └── server.js       # Entry point
├── scripts/            # Verification scripts
├── package.json
└── README.md
```

---


