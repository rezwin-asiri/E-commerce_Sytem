const productModel = require('../models/productModel');
const categoryModel = require('../models/categoryModel');
const { AppError } = require('../utils/apiResponse');

const slugify = (text) => {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const listProducts = async (query, user = null) => {
  const includeInactive = user?.role === 'admin' && query.includeInactive === 'true';
  return productModel.findAll({
    search: query.search || null,
    categoryId: query.category || query.category_id || null,
    brandId: query.brand_id || null,
    minPrice: query.minPrice !== undefined ? query.minPrice : null,
    maxPrice: query.maxPrice !== undefined ? query.maxPrice : null,
    page: query.page || 1,
    limit: query.limit || 10,
    includeInactive,
  });
};

const getProductById = async (id, user = null) => {
  const includeInactive = user?.role === 'admin';
  const product = await productModel.findById(id, { includeInactive });
  if (!product) {
    throw new AppError('Product not found.', 404);
  }
  return product;
};

const createProduct = async (data) => {
  const category = await categoryModel.findById(data.category_id);
  if (!category) {
    throw new AppError('Referenced category does not exist.', 400);
  }

  const brand = await categoryModel.findBrandById(data.brand_id);
  if (!brand) {
    throw new AppError('Referenced brand does not exist.', 400);
  }

  const existingSku = await productModel.findBySku(data.sku);
  if (existingSku) {
    throw new AppError('A product with this SKU already exists.', 409);
  }

  return productModel.create(data);
};

const updateProduct = async (id, data) => {
  const existing = await productModel.findById(id, { includeInactive: true });
  if (!existing) {
    throw new AppError('Product not found.', 404);
  }

  if (data.category_id !== undefined) {
    const category = await categoryModel.findById(data.category_id);
    if (!category) {
      throw new AppError('Referenced category does not exist.', 400);
    }
  }

  if (data.brand_id !== undefined) {
    const brand = await categoryModel.findBrandById(data.brand_id);
    if (!brand) {
      throw new AppError('Referenced brand does not exist.', 400);
    }
  }

  if (data.sku !== undefined && data.sku !== existing.sku) {
    const existingSku = await productModel.findBySku(data.sku);
    if (existingSku) {
      throw new AppError('A product with this SKU already exists.', 409);
    }
  }

  return productModel.update(id, data);
};

const deactivateProduct = async (id) => {
  const existing = await productModel.findById(id, { includeInactive: true });
  if (!existing) {
    throw new AppError('Product not found.', 404);
  }
  await productModel.softDelete(id);
  return productModel.findById(id, { includeInactive: true });
};

const listCategories = async (user = null) => {
  const includeInactive = user?.role === 'admin';
  return categoryModel.findAll({ includeInactive });
};

const getCategoryById = async (id, user = null) => {
  const includeInactive = user?.role === 'admin';
  const category = await categoryModel.findById(id, { includeInactive });
  if (!category) {
    throw new AppError('Category not found.', 404);
  }
  return category;
};

const createCategory = async (data) => {
  const slug = data.slug ? slugify(data.slug) : slugify(data.name);
  const existing = await categoryModel.findByNameOrSlug(data.name, slug);
  if (existing) {
    throw new AppError('Category with this name or slug already exists.', 409);
  }
  return categoryModel.create({
    name: data.name,
    slug,
    description: data.description,
    is_active: data.is_active !== undefined ? data.is_active : true,
  });
};

const updateCategory = async (id, data) => {
  const existing = await categoryModel.findById(id, { includeInactive: true });
  if (!existing) {
    throw new AppError('Category not found.', 404);
  }

  const nextSlug = data.slug ? slugify(data.slug) : undefined;
  return categoryModel.update(id, {
    ...data,
    ...(nextSlug ? { slug: nextSlug } : {}),
  });
};

const deactivateCategory = async (id) => {
  const existing = await categoryModel.findById(id, { includeInactive: true });
  if (!existing) {
    throw new AppError('Category not found.', 404);
  }
  await categoryModel.softDelete(id);
  return categoryModel.findById(id, { includeInactive: true });
};

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deactivateProduct,
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deactivateCategory,
};
