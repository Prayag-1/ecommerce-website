import { useState, useEffect } from 'react';
import api from '../services/api';
import brand from '../config/brand';

export const useContactSettings = () => {
  const [contactSettings, setContactSettings] = useState({
    email: brand.contact.email,
    phone: brand.contact.phone,
    streetAddress: brand.contact.address?.street || '',
    city: brand.contact.address?.city || '',
    province: brand.contact.address?.province || '',
    weekdaysHours: '9:00 AM - 5:00 PM',
    weekendsHours: 'Closed'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchContactSettings = async () => {
      try {
        setLoading(true);
        const response = await api.get('/settings/contact');
        if (response.data.success) {
          setContactSettings(response.data.data);
        }
      } catch (error) {
        // 404 = no contact settings saved yet: keep the defaults quietly
        if (error?.response?.status !== 404) console.error('Error fetching contact settings:', error);
        // Keep default values if API fails
        setError(error);
      } finally {
        setLoading(false);
      }
    };

    fetchContactSettings();
  }, []);

  return { contactSettings, loading, error };
};
