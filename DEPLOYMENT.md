# Deployment Guide: Vercel + Namecheap Domain

## Why Vercel is Better for Next.js

✅ **Built by Next.js creators** - Perfect integration  
✅ **Automatic HTTPS** - SSL certificates included  
✅ **Global CDN** - Fast worldwide  
✅ **Zero server configuration** - No custom server.js needed  
✅ **Automatic deployments** - Push to Git = auto-deploy  
✅ **Free tier** - Great for most projects  
✅ **Easy domain setup** - Simple DNS configuration  

---

## Step 1: Prepare Your Code

### 1.1 Push to GitHub/GitLab/Bitbucket

If you haven't already, create a Git repository:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### 1.2 Note About server.js

The `server.js` file **won't be used on Vercel**. Vercel handles Next.js automatically with serverless functions. You can keep it for local development, but it won't run in production on Vercel.

---

## Step 2: Deploy to Vercel

### Option A: Via Vercel Dashboard (Recommended)

1. **Sign up/Login to Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Sign up with GitHub/GitLab/Bitbucket (free)

2. **Import Your Project**
   - Click "Add New..." → "Project"
   - Import your Git repository
   - Vercel will auto-detect Next.js

3. **Configure Project Settings**
   - **Framework Preset**: Next.js (auto-detected)
   - **Root Directory**: `./` (if repo root)
   - **Build Command**: `npm run build` (auto-filled)
   - **Output Directory**: `.next` (auto-filled)
   - **Install Command**: `npm install --legacy-peer-deps`

4. **Environment Variables** (if needed)
   - Add any `.env` variables in the Vercel dashboard
   - Go to Project → Settings → Environment Variables

5. **Deploy**
   - Click "Deploy"
   - Wait 2-3 minutes
   - Your app will be live at `your-project.vercel.app`

### Option B: Via Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel

# Follow prompts:
# - Set up and deploy? Yes
# - Which scope? Your account
# - Link to existing project? No
# - Project name? (press enter for default)
# - Directory? ./
# - Override settings? No
```

---

## Step 3: Connect Your Namecheap Domain

### 3.1 Get DNS Records from Vercel

1. In Vercel dashboard, go to your **Project**
2. Click **Settings** → **Domains**
3. Click **Add Domain**
4. Enter your domain (e.g., `yourdomain.com`)
5. Vercel will show you DNS records to add

You'll see something like:
```
Type: A
Name: @
Value: 76.76.21.21

Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

### 3.2 Configure DNS in Namecheap

1. **Login to Namecheap**
   - Go to [namecheap.com](https://namecheap.com)
   - Login to your account

2. **Go to Domain List**
   - Click "Domain List" from left menu
   - Find your domain
   - Click "Manage"

3. **Go to Advanced DNS**
   - Scroll to "Nameservers" section
   - Make sure it's set to "Namecheap BasicDNS" (not Custom DNS)
   - Scroll to "Advanced DNS" tab

4. **Add DNS Records**

   **For Root Domain (yourdomain.com):**
   - Click "Add New Record"
   - Type: **A Record**
   - Host: **@**
   - Value: **76.76.21.21** (or the IP Vercel gives you)
   - TTL: **Automatic**
   - Click ✓ to save

   **For WWW Subdomain (www.yourdomain.com):**
   - Click "Add New Record"
   - Type: **CNAME Record**
   - Host: **www**
   - Value: **cname.vercel-dns.com** (or the CNAME Vercel gives you)
   - TTL: **Automatic**
   - Click ✓ to save

5. **Remove Conflicting Records**
   - Delete any existing A records pointing to other IPs
   - Delete any existing CNAME records for www

### 3.3 Verify in Vercel

1. Go back to Vercel dashboard
2. In the domain settings, click "Refresh"
3. Wait 5-10 minutes for DNS propagation
4. Status should change to "Valid Configuration" ✅

---

## Step 4: SSL Certificate (Automatic)

Vercel automatically provisions SSL certificates via Let's Encrypt. Once DNS is configured correctly, HTTPS will be enabled automatically within a few minutes.

---

## Step 5: Test Your Deployment

1. Visit `https://yourdomain.com` (should work)
2. Visit `https://www.yourdomain.com` (should redirect to root)
3. Check HTTPS is working (padlock icon in browser)

---

## Troubleshooting

### DNS Not Working?

- **Wait longer**: DNS can take up to 48 hours (usually 5-30 minutes)
- **Check DNS propagation**: Use [whatsmydns.net](https://whatsmydns.net)
- **Verify records**: Make sure A record points to Vercel's IP
- **Clear cache**: Try incognito mode or different browser

### Build Fails?

- Check build logs in Vercel dashboard
- Ensure `package.json` has correct scripts
- Verify Node.js version (Vercel uses Node 20 by default)
- Check for missing environment variables

### Domain Not Connecting?

- Verify DNS records are correct in Namecheap
- Make sure you added the domain in Vercel first
- Check that TTL is set to Automatic
- Wait for DNS propagation

---

## Continuous Deployment

Once connected, every push to your main branch will automatically deploy to production! 🚀

- Push to `main` → Production deployment
- Create a branch → Preview deployment
- Open a PR → Preview deployment with unique URL

---

## Need Help?

- Vercel Docs: [vercel.com/docs](https://vercel.com/docs)
- Vercel Support: [vercel.com/support](https://vercel.com/support)
- Namecheap Support: [namecheap.com/support](https://namecheap.com/support)

