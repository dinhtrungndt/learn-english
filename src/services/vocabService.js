import apiClient from './apiClient';
import { addQuestProgress } from './questService';

export const matchCategory = (vocab, categoryId) => {
  if (!categoryId || categoryId === 'all') return true;
  if (vocab?.category_id === null || vocab?.category_id === undefined) return false;
  return String(vocab.category_id).toLowerCase() === String(categoryId).toLowerCase();
};

// Lấy danh sách từ vựng cần ôn tập hôm nay (SRS)
export const getVocabulariesForReview = async () => {
  try {
    const response = await apiClient.get('/vocabularies/review');
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi lấy danh sách ôn tập' };
  }
};

// Lấy toàn bộ danh sách từ vựng (tự động phân trang, không bị giới hạn 100 từ)
export const getAllVocabularies = async () => {
  try {
    const pageSize = 200;
    let skip = 0;
    const all = [];

    while (true) {
      const response = await apiClient.get(`/vocabularies/?skip=${skip}&limit=${pageSize}`);
      const batch = Array.isArray(response.data) ? response.data : [];
      all.push(...batch);
      if (batch.length < pageSize) break;
      skip += pageSize;
    }

    return all;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi lấy danh sách từ vựng' };
  }
};

// Thêm từ vựng mới
export const addVocabulary = async (vocabData) => {
  try {
    const response = await apiClient.post('/vocabularies/', vocabData);
    addQuestProgress('words', 1);
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi khi thêm từ vựng' };
  }
};

// Cập nhật kết quả ôn tập (Nhớ hoặc Quên)
export const reviewVocabulary = async (id, remembered) => {
  try {
    const response = await apiClient.put(`/vocabularies/${id}/review`, { remembered });
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi cập nhật tiến độ' };
  }
};

// Cập nhật thông tin từ vựng (nghĩa, ví dụ)
export const updateVocabulary = async (id, vocabData) => {
  try {
    const response = await apiClient.put(`/vocabularies/${id}`, vocabData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi cập nhật từ vựng' };
  }
};

// Xóa từ vựng
export const deleteVocabulary = async (id) => {
  try {
    const response = await apiClient.delete(`/vocabularies/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { detail: 'Lỗi xóa từ vựng' };
  }
};
