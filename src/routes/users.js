import express from 'express';
import { supabase, supabaseAdmin, TABLES } from '../config/supabase.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

// Get all users with filtering and pagination
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const {
      search,
      status,
      page = 1,
      limit = 20
    } = req.query;

    let query = supabaseAdmin
      .from(TABLES.USERS)
      .select(`
        id,
        email,
        first_name,
        last_name,
        phone,
        address,
        created_at,
        last_login,
        status
      `);

    // Apply filters
    if (search) {
      query = query.or(`
        email.ilike.%${search}%,
        first_name.ilike.%${search}%,
        last_name.ilike.%${search}%,
        phone.ilike.%${search}%
      `);
    }

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data: users, error } = await query;

    if (error) {
      console.error('Error fetching users:', error);
      return res.status(500).json({ message: 'Failed to fetch users' });
    }

    // Format users
    const formattedUsers = users.map(user => ({
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      joinDate: user.created_at,
      lastLogin: user.last_login,
      status: user.status || 'active'
    }));

    res.json({ users: formattedUsers });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user by ID with detailed information
router.get('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const { data: user, error } = await supabaseAdmin
      .from(TABLES.USERS)
      .select(`
        *,
        orders(
          id,
          total,
          status,
          created_at
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ message: 'User not found' });
      }
      console.error('Error fetching user:', error);
      return res.status(500).json({ message: 'Failed to fetch user' });
    }

    // Calculate user statistics
    const totalOrders = user.orders.length;
    const totalSpent = user.orders.reduce((sum, order) => sum + (order.total || 0), 0);
    const completedOrders = user.orders.filter(order => order.status === 'delivered').length;

    const formattedUser = {
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      joinDate: user.created_at,
      lastLogin: user.last_login,
      status: user.status || 'active',
      stats: {
        totalOrders,
        totalSpent,
        completedOrders,
        averageOrderValue: totalOrders > 0 ? totalSpent / totalOrders : 0
      }
    };

    res.json({ user: formattedUser });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update user status
router.patch('/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const { data: user, error } = await supabaseAdmin
      .from(TABLES.USERS)
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating user status:', error);
      return res.status(500).json({ message: 'Failed to update user status' });
    }

    res.json({ 
      message: 'User status updated successfully',
      user 
    });
  } catch (error) {
    console.error('User status update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get user statistics
router.get('/stats/overview', authenticateAdmin, async (req, res) => {
  try {
    const { data: users, error } = await supabaseAdmin
      .from(TABLES.USERS)
      .select('id, created_at, status');

    if (error) {
      console.error('Error fetching user stats:', error);
      return res.status(500).json({ message: 'Failed to fetch user statistics' });
    }

    const totalUsers = users.length;
    const activeUsers = users.filter(user => user.status === 'active').length;
    const newUsersThisMonth = users.filter(user => {
      const userDate = new Date(user.created_at);
      const now = new Date();
      return userDate.getMonth() === now.getMonth() && userDate.getFullYear() === now.getFullYear();
    }).length;

    const stats = {
      totalUsers,
      activeUsers,
      newUsersThisMonth,
      inactiveUsers: totalUsers - activeUsers
    };

    res.json({ stats });
  } catch (error) {
    console.error('User stats error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
