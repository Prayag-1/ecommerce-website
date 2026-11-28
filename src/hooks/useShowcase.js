import { useQuery } from '@tanstack/react-query';
import api from '../services/api';

// Active stories ('story') or short videos ('video') for the storefront
export const useShowcase = (kind) => useQuery({
  queryKey: ['showcase', kind],
  queryFn: async () => {
    const response = await api.get('/showcase', { params: { kind } });
    return Array.isArray(response.data?.data) ? response.data.data : [];
  },
  staleTime: 2 * 60 * 1000
});
