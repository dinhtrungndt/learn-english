import apiClient from './apiClient';

const CATEGORY_ORDER_KEY = 'le_category_order_v1';

export const getCategoryOrder = () => {
  try {
    const raw = localStorage.getItem(CATEGORY_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveCategoryOrder = (ids) => {
  try {
    localStorage.setItem(CATEGORY_ORDER_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
};

export const sortCategoriesBySavedOrder = (categories) => {
  if (!Array.isArray(categories)) return [];
  const order = getCategoryOrder();
  if (order.length === 0) return categories;

  const indexMap = new Map(order.map((id, idx) => [String(id), idx]));
  return [...categories].sort((a, b) => {
    const ia = indexMap.has(String(a.id)) ? indexMap.get(String(a.id)) : Number.MAX_SAFE_INTEGER;
    const ib = indexMap.has(String(b.id)) ? indexMap.get(String(b.id)) : Number.MAX_SAFE_INTEGER;
    return ia - ib;
  });
};

export const getCategories = async () => {
  try {
    const response = await apiClient.get('/categories/');
    return sortCategoriesBySavedOrder(response.data);
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi lấy danh sách thư mục' };
  }
};

export const createCategory = async (name) => {
  try {
    const response = await apiClient.post('/categories/', { name });
    const order = getCategoryOrder();
    if (response.data?.id) {
      const newId = String(response.data.id);
      saveCategoryOrder([newId, ...order.filter((item) => String(item) !== newId)]);
    }
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi tạo thư mục' };
  }
};

export const updateCategory = async (id, name) => {
  try {
    const response = await apiClient.put(`/categories/${id}`, { name });
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi đổi tên thư mục' };
  }
};

export const deleteCategory = async (id) => {
  try {
    const response = await apiClient.delete(`/categories/${id}`);
    const order = getCategoryOrder().filter((item) => String(item) !== String(id));
    saveCategoryOrder(order);
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi xóa thư mục' };
  }
};
