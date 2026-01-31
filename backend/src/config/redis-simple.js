// Simplified in-memory Redis replacement (no Redis server needed)

class SimpleRedis {
    constructor() {
        this.store = new Map();
        this.sets = new Map();
        this.hashes = new Map();
        console.log('✓ In-memory Redis initialized');
    }

    async connect() {
        // No-op for compatibility
        return true;
    }

    // String operations
    async get(key) {
        return this.store.get(key) || null;
    }

    async set(key, value) {
        this.store.set(key, value);
        return 'OK';
    }

    // Set operations
    async sAdd(key, ...members) {
        if (!this.sets.has(key)) {
            this.sets.set(key, new Set());
        }
        const set = this.sets.get(key);
        members.forEach(member => set.add(member));
        return members.length;
    }

    async sRem(key, ...members) {
        if (!this.sets.has(key)) return 0;
        const set = this.sets.get(key);
        let removed = 0;
        members.forEach(member => {
            if (set.delete(member)) removed++;
        });
        return removed;
    }

    async sMembers(key) {
        if (!this.sets.has(key)) return [];
        return Array.from(this.sets.get(key));
    }

    // Hash operations
    async hSet(key, field, value) {
        if (!this.hashes.has(key)) {
            this.hashes.set(key, new Map());
        }
        const hash = this.hashes.get(key);
        hash.set(field, value);
        return 1;
    }

    async hGet(key, field) {
        if (!this.hashes.has(key)) return null;
        const hash = this.hashes.get(key);
        return hash.get(field) || null;
    }

    async hDel(key, ...fields) {
        if (!this.hashes.has(key)) return 0;
        const hash = this.hashes.get(key);
        let deleted = 0;
        fields.forEach(field => {
            if (hash.delete(field)) deleted++;
        });
        return deleted;
    }

    async hGetAll(key) {
        if (!this.hashes.has(key)) return {};
        const hash = this.hashes.get(key);
        const obj = {};
        hash.forEach((value, field) => {
            obj[field] = value;
        });
        return obj;
    }

    // Sorted sets (basic implementation for leaderboard)
    async zAdd(key, score, member) {
        if (!this.sets.has(key)) {
            this.sets.set(key, new Map());
        }
        const sortedSet = this.sets.get(key);
        sortedSet.set(member, score);
        return 1;
    }

    async zRange(key, start, stop) {
        if (!this.sets.has(key)) return [];
        const sortedSet = this.sets.get(key);
        const sorted = Array.from(sortedSet.entries())
            .sort((a, b) => a[1] - b[1])
            .map(([member]) => member);

        if (stop === -1) return sorted.slice(start);
        return sorted.slice(start, stop + 1);
    }

    // Utility
    async del(key) {
        this.store.delete(key);
        this.sets.delete(key);
        this.hashes.delete(key);
        return 1;
    }

    async keys(pattern) {
        // Simple pattern matching
        const regex = new RegExp(pattern.replace('*', '.*'));
        return Array.from(this.store.keys()).filter(key => regex.test(key));
    }

    on(event, callback) {
        // Event emitter compatibility
        if (event === 'connect') {
            callback();
        }
    }
}

const redisClient = new SimpleRedis();

module.exports = redisClient;
