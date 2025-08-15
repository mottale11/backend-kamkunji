import express from 'express';
import { z } from 'zod';
import { supabase, supabaseAdmin, TABLES } from '../config/supabase.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

// Get all orders with filtering and pagination
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const {
      search,
      status,
      page = 1,
      limit = 20
    } = req.query;

    let query = supabaseAdmin
      .from(TABLES.ORDERS)
      .select(`
        *,
        users!orders_customer_id_fkey(
          id,
          email,
          first_name,
          last_name,
          phone
        ),
        order_items(
          id,
          quantity,
          price,
          products(
            id,
            name,
            images
          )
        )
      `);

    // Apply filters
    if (search) {
      query = query.or(`
        users.email.ilike.%${search}%,
        users.first_name.ilike.%${search}%,
        users.last_name.ilike.%${search}%,
        id.ilike.%${search}%
      `);
    }

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data: orders, error } = await query;

    if (error) {
      console.error('Error fetching orders:', error);
      return res.status(500).json({ message: 'Failed to fetch orders' });
    }

    // Format orders
    const formattedOrders = orders.map(order => {
      const total = order.order_items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      return {
        ...order,
        total,
        customer: {
          id: order.users.id,
          name: `${order.users.first_name} ${order.users.last_name}`,
          email: order.users.email,
          phone: order.users.phone,
        }
      };
    });

    res.json({ orders: formattedOrders });
  } catch (error) {
    console.error('Orders fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update order status
router.patch('/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, trackingNumber, notes } = req.body;

    const { data: order, error } = await supabaseAdmin
      .from(TABLES.ORDERS)
      .update({
        status,
        tracking_number: trackingNumber,
        notes: notes,
        updated_by: req.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating order:', error);
      return res.status(500).json({ message: 'Failed to update order' });
    }

    res.json({ 
      message: 'Order status updated successfully',
      order 
    });
  } catch (error) {
    console.error('Order status update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
