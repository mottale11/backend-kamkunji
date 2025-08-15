# Kamkunji Backend API

This is the backend API server for the Kamkunji Store marketplace application.

## 🚀 Features

- **Authentication & Authorization**: JWT-based auth for customers and admins
- **Product Management**: CRUD operations for products with inventory tracking
- **Order Management**: Complete order lifecycle management
- **User Management**: Customer profile and admin user management
- **Analytics**: Business intelligence and reporting endpoints
- **Real-time Updates**: WebSocket support for live updates
- **File Upload**: Image and document upload support
- **Payment Integration**: M-Pesa and other payment methods
- **Security**: Rate limiting, CORS, helmet security headers

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: Supabase (PostgreSQL)
- **Authentication**: JWT + bcrypt
- **Validation**: Zod schema validation
- **File Upload**: Multer
- **Security**: Helmet, CORS, Rate Limiting

## 📋 Prerequisites

- Node.js 18+ installed
- Supabase project set up
- Environment variables configured

## 🔧 Installation

1. **Clone the repository**
   ```bash
   cd backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   # Edit .env with your actual values
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

## ⚙️ Environment Variables

Create a `.env` file in the backend directory with the following variables:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Supabase Configuration
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT Secrets (Generate secure random strings)
JWT_SECRET=your_jwt_secret_key_here
CUSTOMER_JWT_SECRET=your_customer_jwt_secret_key_here

# CORS Origins
FRONTEND_URL=http://localhost:3000
ADMIN_FRONTEND_URL=http://localhost:3001

# WhatsApp Integration
WHATSAPP_NUMBER=254700123456
```

## 🗄️ Database Setup

The backend uses Supabase as the database. Make sure you have the following tables set up:

### Core Tables
- `users` - Customer user accounts
- `admin_users` - Admin user accounts
- `products` - Product catalog
- `categories` - Product categories
- `orders` - Customer orders
- `order_items` - Order line items
- `item_submissions` - Sell item requests

### Database Schema Example
```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR UNIQUE NOT NULL,
  password_hash VARCHAR NOT NULL,
  first_name VARCHAR,
  last_name VARCHAR,
  phone VARCHAR,
  address TEXT,
  status VARCHAR DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Products table
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  category VARCHAR NOT NULL,
  stock INTEGER DEFAULT 0,
  status VARCHAR DEFAULT 'active',
  images TEXT[],
  sku VARCHAR UNIQUE,
  created_by UUID REFERENCES admin_users(id),
  updated_by UUID REFERENCES admin_users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Customer registration
- `POST /api/auth/login` - Customer login
- `POST /api/auth/admin/login` - Admin login
- `POST /api/auth/refresh-token` - Refresh JWT token

### Products
- `GET /api/products` - List all products
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create new product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `POST /api/products/bulk` - Bulk operations

### Orders
- `GET /api/orders` - List all orders
- `GET /api/orders/:id` - Get order by ID
- `PATCH /api/orders/:id/status` - Update order status
- `GET /api/orders/stats/overview` - Order statistics

### Users
- `GET /api/users` - List all users
- `GET /api/users/:id` - Get user by ID
- `PATCH /api/users/:id/status` - Update user status
- `GET /api/users/stats/overview` - User statistics

### Analytics
- `GET /api/analytics/overview` - Overview statistics
- `GET /api/analytics/top-products` - Top performing products
- `GET /api/analytics/monthly-trends` - Monthly trends
- `GET /api/analytics/recent-activity` - Recent activity

## 🔐 Authentication

The API uses JWT tokens for authentication. Include the token in the Authorization header:

```bash
Authorization: Bearer <your_jwt_token>
```

### Admin Authentication
Admin endpoints require admin authentication. Use the admin login endpoint to get an admin token.

## 🚦 Rate Limiting

The API implements rate limiting to prevent abuse:
- 100 requests per 15 minutes per IP address
- Custom limits can be configured in the middleware

## 🛡️ Security Features

- **CORS**: Configured for frontend domains
- **Helmet**: Security headers
- **Rate Limiting**: Prevents abuse
- **Input Validation**: Zod schema validation
- **SQL Injection Protection**: Supabase client protection
- **JWT Security**: Secure token handling

## 📊 Health Check

Check if the server is running:
```bash
GET /health
```

Response:
```json
{
  "status": "OK",
  "timestamp": "2024-01-16T10:30:00.000Z",
  "environment": "development"
}
```

## 🧪 Testing

```bash
# Run tests (when implemented)
npm test

# Run with coverage
npm run test:coverage
```

## 🚀 Deployment

### Production Build
```bash
npm run build
npm start
```

### Environment Variables for Production
- Set `NODE_ENV=production`
- Use strong, unique JWT secrets
- Configure production Supabase credentials
- Set appropriate CORS origins

### Docker (Optional)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 📝 API Documentation

For detailed API documentation, see the individual route files or use tools like:
- Swagger/OpenAPI
- Postman collections
- Insomnia

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 📄 License

This project is licensed under the MIT License.
