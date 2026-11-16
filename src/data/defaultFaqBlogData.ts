import { FaqItem, BlogPost } from '../types';

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-mig-01',
    question: 'Can you migrate my existing website from another hosting company?',
    answer: 'Yes! We provide 100% free white-glove website migration for all cPanel, WordPress, and custom PHP websites with zero downtime. Simply submit a migration request from your client dashboard after ordering, provide your previous hosting credentials, and our technical team will transfer your files, databases, SSL certificates, and email accounts seamlessly.',
    category: 'Shared Web Hosting',
    order: 1,
    isActive: true,
    views: 1420,
    helpfulCount: 384,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-dom-02',
    question: 'How does the free domain name work with annual hosting plans?',
    answer: 'When you purchase any hosting package (Shared NVMe, WordPress Cloud, or Reseller) on an Annual, 2-Year, or 3-Year billing cycle, you receive a free domain name registration (.com, .org, .online, .net, or .site) for your first year. The domain is automatically bundled during checkout.',
    category: 'Domains & DNS',
    order: 2,
    isActive: true,
    views: 1190,
    helpfulCount: 290,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-upg-03',
    question: 'Can I upgrade or downgrade my hosting plan at any time?',
    answer: 'Absolutely! Our system features instant mid-cycle proration. You can upgrade CPU cores, RAM limits, NVMe storage, or scale up to a dedicated KVM VPS directly from your client portal without any downtime. You only pay the exact prorated difference for the remaining days of your billing cycle.',
    category: 'General',
    order: 3,
    isActive: true,
    views: 950,
    helpfulCount: 215,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-momo-04',
    question: 'What payment methods are supported for Ghana and international clients?',
    answer: 'We accept instant automated mobile money payments via MTN Mobile Money, Telecel Cash, and AT Money, alongside Visa, Mastercard, Paystack, Flutterwave, and direct bank transfers (GCB, Ecobank, Stanbic). Automated provisioning triggers within 60 seconds of payment receipt.',
    category: 'Billing & MoMo',
    order: 4,
    isActive: true,
    views: 1840,
    helpfulCount: 512,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-cp-05',
    question: 'What control panels and management tools are supported?',
    answer: 'We provide industry-standard cPanel (Jupiter theme) and DirectAdmin. All shared and WordPress hosting packages include cPanel with 1-click WordPress manager, Softaculous 1-click installer (400+ scripts), phpMyAdmin, Node.js selector, and Terminal SSH access.',
    category: 'Shared Web Hosting',
    order: 5,
    isActive: true,
    views: 870,
    helpfulCount: 198,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-wp-06',
    question: 'Why is WordPress faster on LiteSpeed Web Server vs standard Apache?',
    answer: 'LiteSpeed Enterprise features an asynchronous, event-driven engine that consumes drastically less CPU while serving static and dynamic content. Combined with built-in LSCache, Redis object caching, and PCIe Gen 4 NVMe arrays, WordPress pages load up to 10x faster with TTFB under 80ms.',
    category: 'WordPress Cloud Hosting',
    order: 6,
    isActive: true,
    views: 1320,
    helpfulCount: 340,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-vps-07',
    question: 'Do Cloud KVM VPS instances provide dedicated resources and full root access?',
    answer: 'Yes! Every KVM VPS instance provides 100% dedicated vCPU and RAM allocations, dedicated IPv4/IPv6 networking, SolusVM/Virtualizor control panel, and full root SSH access. You can deploy Ubuntu 24.04, Debian 12, AlmaLinux 9, Rocky Linux, Windows Server, or your custom ISO.',
    category: 'Cloud KVM VPS',
    order: 7,
    isActive: true,
    views: 760,
    helpfulCount: 160,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  },
  {
    id: 'faq-res-08',
    question: 'How does Reseller Hosting work with WHM and private nameservers?',
    answer: 'Reseller hosting provides you with WebHost Manager (WHM) access to create, package, and manage independent cPanel accounts for your web design clients. You can set custom disk/bandwidth limits, brand your own private nameservers (ns1.yourdomain.com), and enable overselling with zero server administration headaches.',
    category: 'Reseller Web Hosting',
    order: 8,
    isActive: true,
    views: 1100,
    helpfulCount: 280,
    createdAt: '2026-08-01 10:00:00',
    updatedAt: '2026-08-20 14:30:00'
  }
];

export const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: 'post-litespeed-wp-2026',
    slug: 'how-litespeed-nvme-turbocharge-wordpress-2026',
    title: 'How LiteSpeed Web Server & NVMe SSDs Turbocharge WordPress in 2026',
    excerpt: 'Discover how combining PCIe 4.0 NVMe storage arrays with LiteSpeed Enterprise Web Server and LSCache delivers sub-100ms load times and handles viral traffic spikes seamlessly.',
    category: 'WordPress Performance',
    tags: ['WordPress', 'LiteSpeed', 'NVMe', 'Optimization', 'Speed'],
    coverImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop',
    author: {
      name: 'Kwame Mensah',
      role: 'Chief Infrastructure Architect',
      avatar: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%230f172a'/%3E%3Ctext x='48' y='56' font-family='system-ui,sans-serif' font-size='32' font-weight='800' fill='%2338bdf8' text-anchor='middle'%3EKM%3C/text%3E%3C/svg%3E"
    },
    readTimeMinutes: 5,
    views: 1840,
    likes: 112,
    isPublished: true,
    isFeatured: true,
    publishedAt: '2026-08-20T10:00:00Z',
    updatedAt: '2026-08-22T14:30:00Z',
    seoTitle: 'How LiteSpeed & NVMe Turbocharge WordPress in 2026 | Celoxa Hosting',
    seoDescription: 'Learn why LiteSpeed Enterprise and NVMe SSDs deliver 10x faster WordPress performance and superior Core Web Vitals.',
    comments: [
      {
        id: 'comm-101',
        authorName: 'Ebenezer Boateng',
        authorEmail: 'ebenezer@digighana.com',
        content: 'Upgraded our WooCommerce store from Apache to LiteSpeed NVMe and our checkout latency dropped from 2.4s to 380ms. Excellent breakdown!',
        createdAt: '2026-08-21T08:15:00Z',
        isApproved: true
      }
    ],
    content: `
## Why Speed Dictates Modern E-Commerce Success

In 2026, web page speed is no longer just a technical luxury—it is directly correlated with organic Google rankings, user retention, and conversion rates. Search engines penalize sites with high **Time to First Byte (TTFB)** and sluggish Interaction to Next Paint (INP) scores.

When hosting WordPress on legacy Apache setups, each visitor request spawns heavy PHP processes that compete for disk I/O and RAM. Switching to **LiteSpeed Web Server Enterprise** combined with **Enterprise PCIe 4.0 NVMe storage** changes everything.

---

### The NVMe SSD I/O Advantage

Standard SATA SSDs hit an architectural bandwidth bottleneck around 550 MB/s. In contrast, PCIe 4.0 NVMe drives communicate directly across the motherboard PCIe bus, achieving:

* **Read Speeds:** Up to 7,000 MB/s (12x faster than SATA SSDs)
* **Write Speeds:** Up to 5,000 MB/s
* **Random IOPS:** 1,000,000+ IOPS vs 90,000 IOPS on legacy hardware

For database-heavy applications like WordPress and WooCommerce, where every product search and checkout involves hundreds of MySQL table queries, NVMe drives eliminate disk read queues completely.

---

### LiteSpeed vs Traditional Apache & Nginx

LiteSpeed Enterprise was engineered specifically as an event-driven drop-in replacement for Apache. It reads \`.htaccess\` files natively while outperforming Nginx in dynamic PHP execution.

| Feature | Apache 2.4 | Nginx + PHP-FPM | LiteSpeed Enterprise + LSCache |
| :--- | :--- | :--- | :--- |
| **Architecture** | Process-per-connection | Event-driven | Event-driven + LSAPI |
| **.htaccess Support** | Full | None (Requires rewrite rules) | Full native support |
| **Server-Level Cache** | Plugin required | FastCGI Cache | **LSCache native module** |
| **HTTP/3 & QUIC** | Experimental | Good | **Production native** |
| **Concurrent Conns** | ~1,000 | ~10,000 | **20,000+ per node** |

---

### Best Practices for Tuning LSCache in WordPress

To squeeze maximum speed out of your Celoxa hosting account:

1. **Enable Object Caching (Redis/Memcached):** Offload repeated database queries to in-memory Redis containers.
2. **Turn on CSS/JS Minification & Combine:** Reduce total HTTP requests from 70+ down to under 15.
3. **Lazy Load Images & WebP Replacement:** Serve modern next-gen image formats automatically.
4. **Configure ESI (Edge Side Includes):** Cache entire pages for logged-in WooCommerce shoppers while keeping shopping carts dynamic.

---

### Summary

By migrating your WordPress website to a hosting environment powered by LiteSpeed Enterprise and NVMe storage, you instantly gain lower latency, flawless Core Web Vitals, and the resilience needed to survive viral promotional campaigns.
`
  },
  {
    id: 'post-gtld-global-guide',
    slug: 'the-definitive-guide-to-global-domain-name-registrations',
    title: 'The Definitive Guide to .com, .net, .org & Modern Domain Name Registrations',
    excerpt: 'Everything you need to know about registering .com, .net, .org, .online, .site and other top-tier extensions to protect your brand and boost global rankings.',
    category: 'Domain Strategy',
    tags: ['Domains', '.com', 'Branding', 'Global', 'SEO'],
    coverImage: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200&auto=format&fit=crop',
    author: {
      name: 'Ama Osei',
      role: 'Domain Registrar Specialist',
      avatar: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%231e1b4b'/%3E%3Ctext x='48' y='56' font-family='system-ui,sans-serif' font-size='32' font-weight='800' fill='%23a5b4fc' text-anchor='middle'%3EAO%3C/text%3E%3C/svg%3E"
    },
    readTimeMinutes: 6,
    views: 1210,
    likes: 78,
    isPublished: true,
    isFeatured: false,
    publishedAt: '2026-08-15T14:30:00Z',
    updatedAt: '2026-08-18T09:20:00Z',
    seoTitle: 'The Complete Guide to Global Domain Registration',
    seoDescription: 'Register and protect your business identity with .com, .net, .org, and .online domain names.',
    comments: [],
    content: `
## The Power of Global TLDs in Modern Markets

Top-Level Domains (TLDs) such as **.com**, **.net**, **.org**, and **.online** signal immediate universal credibility to search engines like Google and international customers alike.

When a consumer searches for services like "web design agency" or "cloud software", Google's search algorithms recognize established global TLDs with exceptional authority.

---

### Overview of Premier Domain Extensions

* **.com:** The gold standard commercial domain extension for businesses, startups, and e-commerce stores worldwide.
* **.net:** High-prestige internet infrastructure and tech network identity.
* **.org:** Trusted globally for organizations, open-source projects, and communities.
* **.online:** Modern, versatile digital presence for courses and web platforms.
* **.site:** Clean, accessible extension tailored for websites and digital products.

---

### Step-by-Step Registration Checklist

1. **Verify Availability:** Use our real-time search bar to check if your desired brand name is available.
2. **Review Term Duration:** Choose 1 to 10 years of registration to lock in current pricing.
3. **Configure Custom DNS Nameservers:** Point your nameservers to your hosting cluster (\`ns1.celoxaghana.online\` & \`ns2.celoxaghana.online\`).
4. **Activate DNSSEC:** Safeguard against DNS spoofing attacks by enabling DNSSEC cryptographic signing with 1 click.
`
  },
  {
    id: 'post-cpanel-vs-directadmin',
    slug: 'cpanel-vs-directadmin-selecting-the-best-control-panel',
    title: 'cPanel vs DirectAdmin: Selecting the Best Control Panel for Your Agency',
    excerpt: 'A comprehensive deep dive comparing cPanel/WHM with DirectAdmin on resource consumption, user experience, automated backup capabilities, and licensing costs.',
    category: 'Hosting Guides',
    tags: ['cPanel', 'DirectAdmin', 'Web Hosting', 'DevOps', 'Agencies'],
    coverImage: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&auto=format&fit=crop',
    author: {
      name: 'Kofi Mensah',
      role: 'Senior Support Engineer',
      avatar: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%23064e3b'/%3E%3Ctext x='48' y='56' font-family='system-ui,sans-serif' font-size='32' font-weight='800' fill='%236ee7b7' text-anchor='middle'%3EKM%3C/text%3E%3C/svg%3E"
    },
    readTimeMinutes: 7,
    views: 1450,
    likes: 92,
    isPublished: true,
    isFeatured: false,
    publishedAt: '2026-08-10T09:15:00Z',
    updatedAt: '2026-08-12T11:00:00Z',
    seoTitle: 'cPanel vs DirectAdmin: Which Control Panel is Better in 2026?',
    seoDescription: 'Compare cPanel and DirectAdmin for shared, reseller, and VPS hosting management.',
    comments: [],
    content: `
## Evaluating Modern Server Control Panels

For over two decades, **cPanel** has remained the undisputed gold standard for shared web hosting and reseller accounts. However, recent licensing adjustments and resource considerations have propelled **DirectAdmin** into the limelight.

---

### Key Comparisons

#### 1. User Interface & Learning Curve
* **cPanel (Jupiter Theme):** Familiar to 95% of web developers and end-users. Features categorized search, intuitive icon grids, and one-click access to phpMyAdmin, email accounts, and Softaculous.
* **DirectAdmin (Evolution Theme):** Modern, clean, and customizable skin. Slightly steeper learning curve for non-technical clients, but highly streamlined for developers.

#### 2. Server Resource Overhead
* DirectAdmin uses approximately 40% less baseline RAM than a full cPanel stack, making it an attractive choice on lower-spec KVM VPS instances.
* cPanel includes deeper automated diagnostic utilities, automated SSL renewal watchers, and advanced WHM multi-server clustering tools.

---

### The Verdict

* **Choose cPanel** if you are hosting client websites that require effortless self-service and familiar email interfaces.
* **Choose DirectAdmin** if you are running custom developer microservices or seeking maximum RAM efficiency on virtual servers.
`
  },
  {
    id: 'post-momo-woocommerce-integration',
    slug: 'how-to-accept-ghana-mobile-money-on-woocommerce-store',
    title: 'How to Accept Ghana Mobile Money (MTN MoMo, Telecel) on WooCommerce',
    excerpt: 'Step-by-step tutorial on integrating Paystack and direct Mobile Money webhooks into your WordPress WooCommerce store for instantaneous automated order fulfillment.',
    category: 'E-Commerce',
    tags: ['WooCommerce', 'Mobile Money', 'MTN MoMo', 'Paystack', 'Ghana'],
    coverImage: 'https://images.unsplash.com/photo-1556742049-0a67e5572293?w=1200&auto=format&fit=crop',
    author: {
      name: 'Kwame Mensah',
      role: 'Chief Infrastructure Architect',
      avatar: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%230f172a'/%3E%3Ctext x='48' y='56' font-family='system-ui,sans-serif' font-size='32' font-weight='800' fill='%2338bdf8' text-anchor='middle'%3EKM%3C/text%3E%3C/svg%3E"
    },
    readTimeMinutes: 6,
    views: 2310,
    likes: 164,
    isPublished: true,
    isFeatured: false,
    publishedAt: '2026-07-28T11:20:00Z',
    updatedAt: '2026-08-01T15:10:00Z',
    seoTitle: 'How to Setup Ghana Mobile Money on WooCommerce | Celoxa Tutorial',
    seoDescription: 'Accept MTN MoMo and Telecel Cash automatically on your Ghanaian WordPress e-commerce store.',
    comments: [],
    content: `
## Unlocking Mobile Money in West Africa

Over 85% of online retail transactions in Ghana are completed via Mobile Money. If your WordPress WooCommerce store only accepts international credit cards, you are leaving the vast majority of local customers behind.

---

### Step 1: Install the Payment Gateway Plugin

1. Log into your WordPress admin portal (\`/wp-admin\`).
2. Navigate to **Plugins > Add New**.
3. Search for **Paystack WooCommerce Payment Gateway**.
4. Click **Install Now** and **Activate**.

---

### Step 2: Configure API Keys & Webhooks

1. Open your Paystack dashboard and navigate to **Settings > API Keys & Webhooks**.
2. Copy your **Public Key** and **Secret Key**.
3. Paste them into **WooCommerce > Settings > Payments > Paystack**.
4. Add your store webhook URL to Paystack to ensure orders mark as "Processing / Completed" the split-second the customer authorizes the MoMo prompt on their phone.
`
  }
];
