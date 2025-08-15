import express from 'express';
import { supabase, supabaseAdmin, TABLES } from '../config/supabase.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

// Get overview statistics
router.get('/overview', authenticateAdmin, async (req, res) => {
  try {
    // Get products stats
    const { data: products, error: productsError } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select('id, status, price, stock');

    if (productsError) {
      console.error('Error fetching products:', productsError);
      return res.status(500).json({ message: 'Failed to fetch product statistics' });
    }

    // Get orders stats
    const { data: orders, error: ordersError } = await supabaseAdmin
      .from(TABLES.ORDERS)
      .select('id, total, status, created_at');

    if (ordersError) {
      console.error('Error fetching orders:', ordersError);
      return res.status(500).json({ message: 'Failed to fetch order statistics' });
    }

    // Get users stats
    const { data: users, error: usersError } = await supabaseAdmin
      .from(TABLES.USERS)
      .select('id, created_at');

    if (usersError) {
      console.error('Error fetching users:', usersError);
      return res.status(500).json({ message: 'Failed to fetch user statistics' });
    }

    // Calculate statistics
    const totalProducts = products.length;
    const activeProducts = products.filter(p => p.status === 'active').length;
    const totalProductValue = products.reduce((sum, p) => sum + (p.price * p.stock), 0);

    const totalOrders = orders.length;
    const completedOrders = orders.filter(o => o.status === 'delivered').length;
    const totalRevenue = orders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);

    const totalUsers = users.length;
    const newUsersThisMonth = users.filter(user => {
      const userDate = new Date(user.created_at);
      const now = new Date();
      return userDate.getMonth() === now.getMonth() && userDate.getFullYear() === now.getFullYear();
    }).length;

    // Calculate month-over-month growth
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    
    const lastMonthOrders = orders.filter(o => {
      const orderDate = new Date(o.created_at);
      return orderDate.getMonth() === lastMonth.getMonth() && orderDate.getFullYear() === lastMonth.getFullYear();
    });
    
    const lastMonthRevenue = lastMonthOrders.filter(o => o.status === 'delivered').reduce((sum, o) => sum + o.total, 0);
    const revenueChange = lastMonthRevenue > 0 ? ((totalRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 : 0;

    const stats = {
      overview: {
        totalRevenue,
        totalOrders,
        totalCustomers: totalUsers,
        totalProducts: activeProducts,
        revenueChange: Math.round(revenueChange * 100) / 100,
        ordersChange: 8.2, // Placeholder - calculate actual change
        customersChange: 15.7, // Placeholder - calculate actual change
        productsChange: -2.1 // Placeholder - calculate actual change
      }
    };

    res.json({ stats });
  } catch (error) {
    console.error('Analytics overview error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get top performing products
router.get('/top-products', authenticateAdmin, async (req, res) => {
  try {
    const { data: orderItems, error } = await supabaseAdmin
      .from(TABLES.ORDER_ITEMS)
      .select(`
        quantity,
        price,
        products(
          id,
          name,
          images
        )
      `);

    if (error) {
      console.error('Error fetching order items:', error);
      return res.status(500).json({ message: 'Failed to fetch product performance data' });
    }

    // Group by product and calculate totals
    const productStats = {};
    orderItems.forEach(item => {
      if (item.products) {
        const productId = item.products.id;
        if (!productStats[productId]) {
          productStats[productId] = {
            name: item.products.name,
            sales: 0,
            revenue: 0,
            rating: 4.5 // Placeholder - implement actual rating system
          };
        }
        productStats[productId].sales += item.quantity;
        productStats[productId].revenue += item.price * item.quantity;
      }
    });

    // Convert to array and sort by revenue
    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    res.json({ topProducts });
  } catch (error) {
    console.error('Top products error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get monthly trends
router.get('/monthly-trends', authenticateAdmin, async (req, res) => {
  try {
    const { data: orders, error } = await supabaseAdmin
      .from(TABLES.ORDERS)
      .select('total, created_at, status');

    if (error) {
      console.error('Error fetching orders for trends:', error);
      return res.status(500).json({ message: 'Failed to fetch trend data' });
    }

    // Group by month
    const monthlyData = {};
    orders.forEach(order => {
      const date = new Date(order.created_at);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = {
          month: date.toLocaleDateString('en-US', { month: 'short' }),
          revenue: 0,
          orders: 0,
          customers: 0
        };
      }
      
      monthlyData[monthKey].orders++;
      if (order.status === 'delivered') {
        monthlyData[monthKey].revenue += order.total;
      }
    });

    // Convert to array and sort by date
    const trends = Object.values(monthlyData)
      .sort((a, b) => new Date(a.month) - new Date(b.month))
      .slice(-6); // Last 6 months

    res.json({ monthlyData: trends });
  } catch (error) {
    console.error('Monthly trends error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get recent activity
router.get('/recent-activity', authenticateAdmin, async (req, res) => {
  try {
    // Get recent orders
    const { data: recentOrders, error: ordersError } = await supabaseAdmin
      .from(TABLES.ORDERS)
      .select(`
        id,
        total,
        status,
        created_at,
        users!orders_customer_id_fkey(
          first_name,
          last_name
        )
      `)
      .order('created_at', { ascending: false })
      .limit(5);

    if (ordersError) {
      console.error('Error fetching recent orders:', ordersError);
      return res.status(500).json({ message: 'Failed to fetch recent orders' });
    }

    // Get recent user registrations
    const { data: recentUsers, error: usersError } = await supabaseAdmin
      .from(TABLES.USERS)
      .select('id, first_name, last_name, created_at')
      .order('created_at', { ascending: false })
      .limit(3);

    if (usersError) {
      console.error('Error fetching recent users:', usersError);
      return res.status(500).json({ message: 'Failed to fetch recent users' });
    }

    // Format recent activity
    const recentActivity = [];

    // Add order activities
    recentOrders.forEach(order => {
      const customerName = `${order.users.first_name} ${order.users.last_name}`;
      recentActivity.push({
        type: 'order',
        message: `New order #${order.id} received from ${customerName}`,
        time: getTimeAgo(order.created_at),
        amount: order.total
      });
    });

    // Add user activities
    recentUsers.forEach(user => {
      recentActivity.push({
        type: 'customer',
        message: `New customer ${user.first_name} ${user.last_name} registered`,
        time: getTimeAgo(user.created_at)
      });
    });

    // Sort by time (most recent first)
    recentActivity.sort((a, b) => new Date(b.time) - new Date(a.time));

    res.json({ recentActivity: recentActivity.slice(0, 10) });
  } catch (error) {
    console.error('Recent activity error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Helper function to get time ago
function getTimeAgo(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffInMinutes = Math.floor((now - date) / (1000 * 60));
  
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hours ago`;
  return `${Math.floor(diffInMinutes / 1440)} days ago`;
}

export default router;
