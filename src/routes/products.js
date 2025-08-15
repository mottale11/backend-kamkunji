import express from 'express';
import { z } from 'zod';
import { supabase, supabaseAdmin, TABLES } from '../config/supabase.js';
import { authenticateAdmin } from '../middleware/auth.js';

const router = express.Router();

// Validation schemas
const createProductSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  description: z.string().min(1, 'Product description is required'),
  price: z.number().positive('Price must be positive'),
  category: z.string().min(1, 'Category is required'),
  stock: z.number().int().min(0, 'Stock must be non-negative'),
  status: z.enum(['active', 'inactive']).default('active'),
  images: z.array(z.string().url()).optional(),
  sku: z.string().optional(),
  weight: z.number().positive().optional(),
  dimensions: z.object({
    length: z.number().positive().optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
  }).optional(),
});

const updateProductSchema = createProductSchema.partial();

// Get all products with filtering and pagination
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const {
      search,
      status,
      category,
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;

    let query = supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select(`
        *,
        categories(name)
      `);

    // Apply filters
    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    // Apply sorting
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data: products, error, count } = await query;

    if (error) {
      console.error('Error fetching products:', error);
      return res.status(500).json({ message: 'Failed to fetch products' });
    }

    // Get total count for pagination
    const { count: totalCount } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select('*', { count: 'exact', head: true });

    res.json({
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get single product by ID
router.get('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const { data: product, error } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select(`
        *,
        categories(name),
        order_items(order_id, quantity)
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ message: 'Product not found' });
      }
      console.error('Error fetching product:', error);
      return res.status(500).json({ message: 'Failed to fetch product' });
    }

    res.json({ product });
  } catch (error) {
    console.error('Product fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create new product
router.post('/', authenticateAdmin, async (req, res) => {
  try {
    const validatedData = createProductSchema.parse(req.body);

    // Generate SKU if not provided
    if (!validatedData.sku) {
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substr(2, 5);
      validatedData.sku = `PROD-${timestamp}-${random}`.toUpperCase();
    }

    const { data: product, error } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .insert({
        ...validatedData,
        created_by: req.user.id,
        updated_by: req.user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating product:', error);
      return res.status(500).json({ message: 'Failed to create product' });
    }

    res.status(201).json({ 
      message: 'Product created successfully',
      product 
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        message: 'Validation error',
        errors: error.errors 
      });
    }
    console.error('Product creation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update product
router.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const validatedData = updateProductSchema.parse(req.body);

    // Check if product exists
    const { data: existingProduct, error: fetchError } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select('id')
      .eq('id', id)
      .single();

    if (fetchError || !existingProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const { data: product, error } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .update({
        ...validatedData,
        updated_by: req.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating product:', error);
      return res.status(500).json({ message: 'Failed to update product' });
    }

    res.json({ 
      message: 'Product updated successfully',
      product 
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ 
        message: 'Validation error',
        errors: error.errors 
      });
    }
    console.error('Product update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete product
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Check if product exists
    const { data: existingProduct, error: fetchError } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .select('id, status')
      .eq('id', id)
      .single();

    if (fetchError || !existingProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check if product has active orders
    const { data: activeOrders, error: orderError } = await supabaseAdmin
      .from(TABLES.ORDER_ITEMS)
      .select('order_id')
      .eq('product_id', id)
      .limit(1);

    if (orderError) {
      console.error('Error checking orders:', orderError);
      return res.status(500).json({ message: 'Failed to check product orders' });
    }

    if (activeOrders && activeOrders.length > 0) {
      // Soft delete - mark as deleted instead of removing
      const { error: updateError } = await supabaseAdmin
        .from(TABLES.PRODUCTS)
        .update({
          status: 'deleted',
          updated_by: req.user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (updateError) {
        console.error('Error soft deleting product:', updateError);
        return res.status(500).json({ message: 'Failed to delete product' });
      }

      return res.json({ message: 'Product marked as deleted (has active orders)' });
    }

    // Hard delete if no active orders
    const { error: deleteError } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('Error deleting product:', deleteError);
      return res.status(500).json({ message: 'Failed to delete product' });
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Product deletion error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Bulk operations
router.post('/bulk', authenticateAdmin, async (req, res) => {
  try {
    const { action, productIds, data } = req.body;

    if (!action || !productIds || !Array.isArray(productIds)) {
      return res.status(400).json({ message: 'Invalid bulk operation parameters' });
    }

    let updateData = {};

    switch (action) {
      case 'activate':
        updateData = { status: 'active' };
        break;
      case 'deactivate':
        updateData = { status: 'inactive' };
        break;
      case 'update':
        if (!data) {
          return res.status(400).json({ message: 'Update data required' });
        }
        updateData = data;
        break;
      default:
        return res.status(400).json({ message: 'Invalid action' });
    }

    updateData.updated_by = req.user.id;
    updateData.updated_at = new Date().toISOString();

    const { data: updatedProducts, error } = await supabaseAdmin
      .from(TABLES.PRODUCTS)
      .update(updateData)
      .in('id', productIds)
      .select();

    if (error) {
      console.error('Bulk operation error:', error);
      return res.status(500).json({ message: 'Failed to perform bulk operation' });
    }

    res.json({ 
      message: `Bulk operation '${action}' completed successfully`,
      updatedCount: updatedProducts.length,
      products: updatedProducts
    });
  } catch (error) {
    console.error('Bulk operation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get product statistics
router.get('/stats/overview', authenticateAdmin, async (req, res) => {
  try {
    const { data: stats, error } = await supabaseAdmin
      .rpc('get_product_stats');

    if (error) {
      console.error('Error fetching product stats:', error);
      return res.status(500).json({ message: 'Failed to fetch product statistics' });
    }

    res.json({ stats });
  } catch (error) {
    console.error('Product stats error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

export default router;
