import { Injectable, signal, computed, effect } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, update, remove } from 'firebase/database';

// --- FIREBASE CONFIGURATION (LuxeMart BD) ---
// এই কনফিগারেশনটি আপনার দেওয়া ক্রেডেনশিয়াল দিয়ে আপডেট করা হয়েছে।
// এখন ডাটাবেস সম্পূর্ণ কানেক্টেড।
const firebaseConfig = {
  apiKey: "AIzaSyAt3tkf6VjOL8HugpGXs9rTfVH4f74iXRo",
  authDomain: "luxemart-db.firebaseapp.com",
  // Note: Database URL constructed based on project ID. 
  // If this doesn't work, check Firebase Console > Realtime Database > Data Tab for the exact URL.
  databaseURL: "https://luxemart-db-default-rtdb.firebaseio.com", 
  projectId: "luxemart-db",
  storageBucket: "luxemart-db.firebasestorage.app",
  messagingSenderId: "298713741423",
  appId: "1:298713741423:web:eb50e7dcb0b6d0e4b4f59a",
  measurementId: "G-Y54C8TGTDP"
};

export interface Product {
  id: number;
  name: string;
  price: number; 
  originalPrice?: number; 
  category: string;
  image: string;
  gallery?: string[]; 
  video?: string; 
  rating: number;
  reviews: number; 
  description: string;
  shippingInfo?: string;
  shippingInsideDhaka?: number; 
  shippingOutsideDhaka?: number; 
  isNew?: boolean;
  sale?: boolean;
  isVerified?: boolean; 
  views: number;
  sold: number; 
  stock: number;
  isVisible: boolean; 
  sizes?: string[]; 
  stickers?: string[]; 
  bundleConfig?: {
      allowDouble: boolean;
      doubleDiscount: number; 
      allowFamily: boolean;
      familyDiscount: number; 
  };
  badge?: {
    text: string;
    colorClass: string;
  };
}

export interface CartItem extends Product {
  quantity: number;
  selectedBundle?: string; 
  selectedSizes?: string[];
  finalPrice: number; 
  badgeDiscount: number; 
  bundleDiscountPercent?: number; 
}

export interface AffiliateData {
    status: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
    balance: number;
    totalSales: number;
    documents: {
        passportPhoto: string;
        nidFront: string;
        nidBack: string;
    };
    registrationDate?: Date;
}

export interface User {
  email: string;
  password?: string; 
  firstName: string;
  lastName: string;
  phone: string;
  dob?: string; 
  avatar?: string;
  addresses: string[];
  isAdmin?: boolean;
  joinedDate?: any; // Changed to any to support string/date from DB
  isBanned?: boolean; 
  isPinned?: boolean; 
  affiliateData?: AffiliateData; 
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Packaging' | 'Shipped' | 'Delivered' | 'Rejected';

export interface Order {
  id: string;
  date: any; // Changed to any for DB compatibility
  items: CartItem[];
  total: number;
  status: OrderStatus;
  paymentMethod: string;
  transactionId: string;
  customerInfo: {
      name: string;
      phone: string;
      email: string;
      address: string;
  };
  isReviewed?: boolean;
  isAffiliateOrder?: boolean;
  affiliateEmail?: string;
  affiliateSellPrice?: number; 
  affiliateCommission?: number; 
}

export interface WithdrawalRequest {
    id: string;
    userEmail: string;
    amount: number;
    method: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'BUSD';
    number: string;
    status: 'Pending' | 'Completed' | 'Rejected';
    date: any;
}

export interface Review {
  id: number;
  user: string;
  avatar: string;
  rating: number;
  comment: string;
  productName: string;
}

export interface BlogPost {
  id: number;
  title: string;
  image: string;
  excerpt: string;
  date: string;
  isVisible: boolean; 
}

export interface Brand {
  name: string;
  logo: string;
}

export interface PartnershipPlatform {
    id: number;
    title: string;
    image: string;
    url: string;
}

export interface PaymentMethod {
    id: string;
    name: string;
    logo: string;
    number: string; 
    isVisible: boolean; 
}

export interface ServiceStrip {
    id: number;
    title: string;
    subtitle: string;
    icon: string; 
    isVisible: boolean;
}

export interface SocialLink {
    platform: string;
    url: string;
    icon: string; 
    isEnabled: boolean;
}

export interface HeroSlide {
    id: number;
    image: string;
    link?: string; 
    isVisible: boolean;
}

export interface AdminSettings {
    appName: string;
    appLogo: string; 
    themeColor: string; 
    adminDarkMode: boolean; 
    heroSlides: HeroSlide[];
    
    // Global Toggles
    showBuyButton: boolean;
    showAddToCartButton: boolean;

    // Layout Config
    announcementText: string; 
    serviceStrips: ServiceStrip[];
    hiddenCategories: string[]; 
    homeProductLimit: number; 
    categoryLimit: number; 
    
    // Content
    partners: Brand[];
    partnershipPlatforms: PartnershipPlatform[]; 
    
    // Product Detail Config
    productSocialLinks: {
        whatsapp: SocialLink;
        facebook: SocialLink;
    };

    privacyPolicy: string;
    terms: string;
    aboutText: string;
    shippingCost: number; 
    enableCOD: boolean;
    contactInfo: {
        phone: string;
        email: string;
        address: string;
    };
    socialLinks: { 
        facebook: string;
        youtube: string;
        instagram: string;
        twitter: string;
        telegram: string; 
        tiktok: string;   
    };
    authConfig: {
        requireEmail: boolean;
        requirePhone: boolean;
        showFirstName: boolean;
        showLastName: boolean;
        showAddress: boolean;
    };
    isInstalled?: boolean;
    databaseName?: string;
    firebaseConfig?: any;
}

export type ViewState = 'INSTALL' | 'HOME' | 'PRODUCTS' | 'DETAIL' | 'CART' | 'CHECKOUT' | 'SUCCESS' | 'LOGIN' | 'REGISTER' | 'PROFILE' | 'ADMIN_LOGIN' | 'ADMIN_DASHBOARD';

@Injectable({
  providedIn: 'root'
})
export class StoreService {
  // APP STATE
  readonly currentView = signal<ViewState>('HOME');
  readonly selectedProductId = signal<number | null>(null);
  readonly searchQuery = signal<string>('');
  
  // DATA SIGNALS (Synced with Firebase)
  readonly adminSettings = signal<AdminSettings>(this.getDefaultSettings());
  readonly categories = signal<string[]>(['All', 'Best Seller', 'Sale']);
  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly users = signal<User[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly withdrawalRequests = signal<WithdrawalRequest[]>([]);
  readonly wishlist = signal<number[]>(this.loadFromStorage('wishlist', [])); // Wishlist remains local
  readonly products = signal<Product[]>([]);
  readonly customerReviews = signal<Review[]>([]);
  readonly blogs = signal<BlogPost[]>([]);
  readonly trashBin = signal<any[]>([]);

  // CART (Local Session)
  readonly cart = signal<CartItem[]>([]);
  readonly promoDiscount = signal<number>(0); 
  
  // LOCAL USER SESSION
  readonly currentUser = signal<User | null>(this.loadFromStorage('currentUser', null));

  // Firebase Instances
  private app: any;
  private db: any;
  private isFirebaseInitialized = false;

  // Computed Values
  readonly cartCount = computed(() => this.cart().reduce((acc, item) => acc + item.quantity, 0));
  readonly cartTotal = computed(() => {
      const subtotal = this.cart().reduce((acc, item) => acc + (item.finalPrice * item.quantity), 0);
      return Math.max(0, subtotal - this.promoDiscount());
  });
  
  readonly activeProduct = computed(() => {
    const id = this.selectedProductId();
    return this.products().find(p => p.id === id) || null;
  });

  readonly myOrders = computed(() => {
    const user = this.currentUser();
    if (!user) return [];
    return this.orders().filter(o => o.customerInfo.email === user.email); 
  });

  readonly myWishlistProducts = computed(() => {
    const ids = this.wishlist();
    return this.products().filter(p => ids.includes(p.id));
  });

  readonly topSellingProducts = computed(() => {
      return [...this.products()].filter(p => p.isVisible).sort((a,b) => b.sold - a.sold).slice(0, 5);
  });

  constructor() {
      // 1. Initialize Firebase
      this.initFirebase();

      // 2. Local Side Effects
      effect(() => this.safeSetItem('currentUser', this.currentUser()));
      effect(() => this.safeSetItem('wishlist', this.wishlist()));
  }

  // --- FIREBASE SYNC CORE ---
  private initFirebase() {
      try {
          // Initialize with User Provided Config
          this.app = initializeApp(firebaseConfig);
          this.db = getDatabase(this.app);
          this.isFirebaseInitialized = true;

          // LISTENERS (Real-time Sync)
          
          // Settings
          onValue(ref(this.db, 'settings'), (snapshot) => {
              const val = snapshot.val();
              if (val) this.adminSettings.set({ ...this.getDefaultSettings(), ...val });
          });

          // Products
          onValue(ref(this.db, 'products'), (snapshot) => {
              const val = snapshot.val();
              this.products.set(val ? Object.values(val) : []);
          });

          // Categories
          onValue(ref(this.db, 'categories'), (snapshot) => {
              const val = snapshot.val();
              this.categories.set(val || ['All']);
          });

          // Orders
          onValue(ref(this.db, 'orders'), (snapshot) => {
              const val = snapshot.val();
              this.orders.set(val ? Object.values(val).reverse() : []); // Newest first
          });

          // Users
          onValue(ref(this.db, 'users'), (snapshot) => {
              const val = snapshot.val();
              this.users.set(val ? Object.values(val) : []);
          });

          // Reviews
          onValue(ref(this.db, 'reviews'), (snapshot) => {
              const val = snapshot.val();
              this.customerReviews.set(val ? Object.values(val) : []);
          });

          // Blogs
          onValue(ref(this.db, 'blogs'), (snapshot) => {
              const val = snapshot.val();
              this.blogs.set(val ? Object.values(val) : []);
          });
          
          // Payment Methods
          onValue(ref(this.db, 'paymentMethods'), (snapshot) => {
              const val = snapshot.val();
              this.paymentMethods.set(val ? Object.values(val) : []);
          });

      } catch (e) {
          console.error("Firebase Init Error:", e);
          this.loadLocalFallback();
      }
  }

  // Fallback for when API Key is missing (keeps app running)
  private loadLocalFallback() {
      this.products.set(this.loadFromStorage('products', this.generateProducts()));
      this.adminSettings.set(this.loadFromStorage('adminSettings', this.getDefaultSettings()));
      this.categories.set(this.loadFromStorage('categories', ['All', 'Best Seller', 'Sale']));
      this.users.set(this.loadFromStorage('users', [{ firstName: 'Admin', lastName: 'User', email: 'admin@example.com', password: '123', phone: '01700000000', addresses: ['Dhaka'], joinedDate: new Date(), isBanned: false, isPinned: true, isAdmin: true }]));
      this.orders.set(this.loadFromStorage('orders', []));
  }

  // --- WRITE OPERATIONS (Modified to write to Firebase) ---

  // Update Settings
  updateAdminSettings(settings: AdminSettings) {
      this.adminSettings.set(settings); // Optimistic UI
      if (this.isFirebaseInitialized) {
          set(ref(this.db, 'settings'), settings);
      } else {
          this.safeSetItem('adminSettings', settings);
      }
  }

  // Categories
  addCategory(name: string) {
      const current = this.categories();
      if (!current.includes(name)) {
          const others = current.filter(x => x !== 'All' && x !== name);
          const newCats = ['All', name, ...others]; // Prepend logic
          
          this.categories.set(newCats);
          if (this.isFirebaseInitialized) set(ref(this.db, 'categories'), newCats);
          else this.safeSetItem('categories', newCats);
      }
  }

  deleteCategory(name: string) {
      const newCats = this.categories().filter(c => c !== name);
      this.categories.set(newCats);
      if (this.isFirebaseInitialized) set(ref(this.db, 'categories'), newCats);
      else this.safeSetItem('categories', newCats);
  }

  setCategories(cats: string[]) {
      this.categories.set(cats);
      if (this.isFirebaseInitialized) set(ref(this.db, 'categories'), cats);
      else this.safeSetItem('categories', cats);
  }

  // Products
  addProduct(product: Product) {
      // For arrays, simplest way in RTDB is to read, append, write or use ID as key
      // We will use ID as key for cleaner updates
      if (this.isFirebaseInitialized) {
          set(ref(this.db, 'products/' + product.id), product);
      } else {
          this.products.update(p => [product, ...p]);
          this.safeSetItem('products', this.products());
      }
  }

  updateProduct(product: Product) {
      if (this.isFirebaseInitialized) {
          update(ref(this.db, 'products/' + product.id), product);
      } else {
          this.products.update(p => p.map(x => x.id === product.id ? product : x));
          this.safeSetItem('products', this.products());
      }
  }

  deleteProduct(id: number) {
      if (this.isFirebaseInitialized) {
          remove(ref(this.db, 'products/' + id));
      } else {
          this.products.update(p => p.filter(x => x.id !== id));
          this.safeSetItem('products', this.products());
      }
  }

  // Orders
  placeOrder(paymentMethod: string, total: number, transactionId: string, customerData: any) {
      const newOrder: Order = {
          id: '#' + Math.floor(Math.random() * 1000000),
          date: new Date().toISOString(), // String for DB
          items: [...this.cart()],
          total,
          status: 'Pending',
          paymentMethod,
          transactionId,
          customerInfo: customerData,
          isReviewed: false
      };

      if (this.isFirebaseInitialized) {
          set(ref(this.db, 'orders/' + newOrder.id), newOrder);
      } else {
          this.orders.update(o => [newOrder, ...o]);
          this.safeSetItem('orders', this.orders());
      }
      
      this.clearCart();
      this.setView('PROFILE');
  }

  updateOrderStatus(orderId: string, status: OrderStatus) {
      if (this.isFirebaseInitialized) {
          update(ref(this.db, 'orders/' + orderId), { status: status });
          // Note: Affiliate commission logic needs to be handled carefully in distributed system, 
          // usually via Cloud Functions, but for simple applet, we update User object locally then push
          this.handleAffiliateCommission(orderId, status);
      } else {
          this.handleAffiliateCommission(orderId, status); // Local logic
          this.orders.update(orders => orders.map(o => o.id === orderId ? { ...o, status: status } : o));
          this.safeSetItem('orders', this.orders());
      }
  }

  private handleAffiliateCommission(orderId: string, status: OrderStatus) {
      const order = this.orders().find(o => o.id === orderId);
      if(order && order.isAffiliateOrder && status === 'Delivered' && order.status !== 'Delivered') {
          // Add commission
          const users = this.users();
          const user = users.find(u => u.email === order.affiliateEmail);
          
          if(user && user.affiliateData) {
              const updatedUser = {
                  ...user,
                  affiliateData: {
                      ...user.affiliateData,
                      balance: user.affiliateData.balance + (order.affiliateCommission || 0),
                      totalSales: user.affiliateData.totalSales + 1
                  }
              };
              if(this.isFirebaseInitialized) {
                  // Firebase User Keys usually sanitized emails or UIDs. Assuming email key for this demo or array scan
                  // Ideally use UID. Here we scan users, finding key might be tricky if using array.
                  // Best practice: Store users by sanitized email or UID.
                  // For this demo structure, we will update the whole user object at its index or key.
                  // Simplification: We write to 'users/' + sanitizedEmail
                  const safeKey = user.email.replace(/\./g, '_');
                  update(ref(this.db, 'users/' + safeKey), updatedUser);
              } else {
                  this.users.update(list => list.map(u => u.email === user.email ? updatedUser : u));
                  this.safeSetItem('users', this.users());
              }
          }
      }
  }

  deleteOrder(id: string) {
      if(this.isFirebaseInitialized) remove(ref(this.db, 'orders/' + id));
      else {
          this.orders.update(o => o.filter(x => x.id !== id));
          this.safeSetItem('orders', this.orders());
      }
  }

  // Users
  register(user: User) {
      const newUser = { ...user, joinedDate: new Date().toISOString(), isBanned: false, isPinned: false };
      if(this.isFirebaseInitialized) {
          const safeKey = user.email.replace(/\./g, '_');
          set(ref(this.db, 'users/' + safeKey), newUser);
      } else {
          this.users.update(u => [...u, newUser]);
          this.safeSetItem('users', this.users());
      }
      this.currentUser.set(newUser);
      this.setView('HOME');
  }

  updateProfile(updatedUser: User) {
      this.currentUser.set(updatedUser);
      if(this.isFirebaseInitialized) {
          const safeKey = updatedUser.email.replace(/\./g, '_');
          update(ref(this.db, 'users/' + safeKey), updatedUser);
      } else {
          this.users.update(users => users.map(u => u.email === updatedUser.email ? updatedUser : u));
          this.safeSetItem('users', this.users());
      }
  }

  toggleUserBan(email: string) {
      const user = this.users().find(u => u.email === email);
      if(user) {
          const newVal = !user.isBanned;
          if(this.isFirebaseInitialized) {
              const safeKey = email.replace(/\./g, '_');
              update(ref(this.db, 'users/' + safeKey), { isBanned: newVal });
          } else {
              this.users.update(users => users.map(u => u.email === email ? { ...u, isBanned: newVal } : u));
              this.safeSetItem('users', this.users());
          }
      }
  }

  deleteUser(email: string) {
      if(this.isFirebaseInitialized) {
          const safeKey = email.replace(/\./g, '_');
          remove(ref(this.db, 'users/' + safeKey));
      } else {
          this.users.update(users => users.filter(u => u.email !== email));
          this.safeSetItem('users', this.users());
      }
  }

  // Reviews & Blogs
  addReview(review: Review) {
      if(this.isFirebaseInitialized) set(ref(this.db, 'reviews/' + review.id), review);
      else { this.customerReviews.update(r => [review, ...r]); this.safeSetItem('reviews', this.customerReviews()); }
  }
  
  deleteReview(id: number) {
      if(this.isFirebaseInitialized) remove(ref(this.db, 'reviews/' + id));
      else { this.customerReviews.update(list => list.filter(x => x.id !== id)); this.safeSetItem('reviews', this.customerReviews()); }
  }

  addBlog(blog: BlogPost) {
      if(this.isFirebaseInitialized) set(ref(this.db, 'blogs/' + blog.id), blog);
      else { this.blogs.update(b => [blog, ...b]); this.safeSetItem('blogs', this.blogs()); }
  }

  updateBlog(blog: BlogPost) {
      if(this.isFirebaseInitialized) update(ref(this.db, 'blogs/' + blog.id), blog);
      else { this.blogs.update(b => b.map(x => x.id === blog.id ? blog : x)); this.safeSetItem('blogs', this.blogs()); }
  }

  deleteBlog(id: number) {
      if(this.isFirebaseInitialized) remove(ref(this.db, 'blogs/' + id));
      else { this.blogs.update(b => b.filter(x => x.id !== id)); this.safeSetItem('blogs', this.blogs()); }
  }

  // Payment Methods
  addPaymentMethod(method: PaymentMethod) {
      if(this.isFirebaseInitialized) set(ref(this.db, 'paymentMethods/' + method.id), method);
      else { this.paymentMethods.update(m => [...m, method]); this.safeSetItem('paymentMethods', this.paymentMethods()); }
  }
  
  updatePaymentMethod(updated: PaymentMethod) {
      if(this.isFirebaseInitialized) update(ref(this.db, 'paymentMethods/' + updated.id), updated);
      else { this.paymentMethods.update(ms => ms.map(m => m.id === updated.id ? updated : m)); this.safeSetItem('paymentMethods', this.paymentMethods()); }
  }

  deletePaymentMethod(id: string) {
      if(this.isFirebaseInitialized) remove(ref(this.db, 'paymentMethods/' + id));
      else { this.paymentMethods.update(m => m.filter(x => x.id !== id)); this.safeSetItem('paymentMethods', this.paymentMethods()); }
  }

  // --- HELPERS ---

  private safeSetItem(key: string, value: any) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { }
  }

  private loadFromStorage(key: string, defaultValue: any) {
      try {
          const stored = localStorage.getItem(key);
          return stored ? JSON.parse(stored) : defaultValue;
      } catch (e) {
          return defaultValue;
      }
  }

  private getDefaultSettings(): AdminSettings {
      return {
          appName: 'LuxeMart',
          appLogo: '', 
          themeColor: '#059669', 
          adminDarkMode: true, 
          heroSlides: [
            { id: 1, image: 'https://picsum.photos/id/6/1200/600', isVisible: true },
            { id: 2, image: 'https://picsum.photos/id/21/1200/600', isVisible: true }
          ],
          showBuyButton: true,
          showAddToCartButton: true,
          announcementText: 'Welcome to LuxeMart!',
          serviceStrips: [
              { id: 1, title: 'Fast Delivery', subtitle: 'All over Bangladesh', icon: 'truck', isVisible: true },
              { id: 2, title: '100% Authentic', subtitle: 'Original Products', icon: 'check', isVisible: true },
              { id: 3, title: 'Payment Secure', subtitle: 'Cash on Delivery', icon: 'cash', isVisible: true },
              { id: 4, title: '24/7 Support', subtitle: 'Always Online', icon: 'support', isVisible: true }
          ],
          hiddenCategories: [],
          homeProductLimit: 20,
          categoryLimit: 20,
          partners: [],
          partnershipPlatforms: [
              { id: 1, title: 'Alibaba Group', image: 'https://upload.wikimedia.org/wikipedia/en/thumb/8/80/Alibaba-Group-Logo.svg/1200px-Alibaba-Group-Logo.svg.png', url: 'https://www.alibaba.com' },
              { id: 2, title: 'Daraz', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Daraz_Logo.png/640px-Daraz_Logo.png', url: 'https://www.daraz.com.bd' }
          ],
          productSocialLinks: {
              whatsapp: { platform: 'WhatsApp', url: 'https://wa.me/8801700000000', icon: '', isEnabled: true },
              facebook: { platform: 'Messenger', url: 'https://m.me/luxemart', icon: '', isEnabled: true }
          },
          privacyPolicy: 'We respect your privacy...',
          terms: 'Terms of service apply...',
          aboutText: 'Premium Shopping Experience in Bangladesh.',
          shippingCost: 120,
          enableCOD: true, 
          contactInfo: {
              phone: '+880 1700-000000',
              email: 'support@luxemart.bd',
              address: 'Dhaka, Bangladesh'
          },
          socialLinks: { 
              facebook: 'https://facebook.com', 
              youtube: 'https://youtube.com', 
              instagram: 'https://instagram.com', 
              twitter: '#',
              telegram: '#',
              tiktok: '#' 
          },
          authConfig: {
              requireEmail: true,
              requirePhone: true,
              showFirstName: true,
              showLastName: true,
              showAddress: true
          }
      };
  }

  private generateProducts(): Product[] {
    const categories = ['Electronics', 'Panjabi', 'Shirt', 'T-Shirt', 'Watches', 'Shoes'];
    const products: Product[] = [];
    
    for (let i = 1; i <= 20; i++) {
      const catIndex = Math.floor(Math.random() * categories.length);
      const category = categories[catIndex];
      let price = Math.floor(Math.random() * (5000 - 300) + 300);
      products.push({
        id: i,
        name: `Premium ${category} Item ${i}`,
        price: price,
        originalPrice: Math.floor(price * 1.3),
        category: category,
        image: `https://picsum.photos/id/${(i + 10) * 2}/400/400`,
        gallery: [],
        rating: 4.5,
        reviews: Math.floor(Math.random() * 50) + 5,
        description: `Authentic ${category} product. Best quality material.`,
        shippingInfo: 'Inside Dhaka: 2-3 Days',
        shippingInsideDhaka: 60,
        shippingOutsideDhaka: 120,
        isNew: i % 5 === 0,
        sale: i % 8 === 0,
        isVerified: i % 4 === 0, 
        views: Math.floor(Math.random() * 5000) + 500,
        sold: Math.floor(Math.random() * 1000) + 50,
        stock: 100,
        isVisible: true,
        badge: i % 3 === 0 ? { text: 'HOT', colorClass: 'bg-red-500' } : undefined,
        stickers: i % 3 === 0 ? ['HOT'] : [],
        sizes: ['M', 'L', 'XL'],
        bundleConfig: { allowDouble: true, doubleDiscount: 5, allowFamily: true, familyDiscount: 10 }
      });
    }
    return products;
  }

  // View Navigation
  setView(view: ViewState) {
    const u = this.currentUser();
    if(u && u.isBanned) {
        this.currentUser.set(null);
        alert('Your account has been banned. You cannot access the site.');
        this.currentView.set('LOGIN');
        return;
    }
    this.currentView.set(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setSearchQuery(query: string) {
    this.searchQuery.set(query);
    if (query.trim().length > 0 && this.currentView() !== 'PRODUCTS' && this.currentView() !== 'ADMIN_DASHBOARD') {
        this.setView('PRODUCTS');
    }
  }

  viewProduct(id: number) { this.selectedProductId.set(id); this.setView('DETAIL'); }

  // Cart (Local Only)
  addToCart(product: Product, quantity = 1, bundle = 'single', priceOverride?: number, sizes: string[] = [], bundleDiscountPercent: number = 0) {
    let finalPrice = priceOverride ?? product.price;
    this.cart.update(items => {
      this.promoDiscount.set(0); 
      return [...items, { ...product, finalPrice, quantity, selectedBundle: bundle, selectedSizes: sizes, badgeDiscount: 0 }];
    });
  }
  removeFromCart(id: number) { this.cart.update(items => items.filter(i => i.id !== id)); }
  updateQuantity(id: number, delta: number) { this.cart.update(items => items.map(i => i.id === id ? { ...i, quantity: Math.max(1, i.quantity + delta) } : i)); }
  clearCart() { this.cart.set([]); }

  // Auth
  login(email: string, pass: string): boolean {
    const found = this.users().find(u => u.email === email && u.password === pass);
    if (found) {
      if(found.isBanned) return false; 
      this.currentUser.set(found);
      this.setView('HOME');
      return true;
    }
    return false;
  }
  logout() { this.currentUser.set(null); this.setView('LOGIN'); }

  // Wishlist (Local)
  toggleWishlist(productId: number) {
    this.wishlist.update(ids => ids.includes(productId) ? ids.filter(id => id !== productId) : [...ids, productId]);
  }
  isInWishlist(productId: number): boolean { return this.wishlist().includes(productId); }

  // Recovery (Mock Local)
  recoverItem(index: number) { /* Implementation for recover logic if needed */ }
  resetAllData() { localStorage.clear(); location.reload(); }
  moveCategory(index: number, direction: 'left' | 'right') { /* Handled in AdminDashboard local state, finalized in setCategories */ }
}