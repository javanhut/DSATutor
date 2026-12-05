package judge

import (
	"testing"

	"dsatutor/internal/practice"
)

// TestArraysHashingImplDrills checks the reference of each hash table drill passes, and that an update that appends, a remove that wipes the bucket, a lookup that ignores keys, an off-by-one load factor, a resize without rehash and a map that never resizes all fail.
func TestArraysHashingImplDrills(t *testing.T) {
	if testing.Short() {
		t.Skip("runs Python for every test case")
	}
	find := func(id string) *practice.Problem {
		for _, q := range practice.EmbeddedProblems {
			if q.ID == id {
				return q
			}
		}
		t.Fatalf("no problem %s", id)
		return nil
	}
	for _, id := range []string{"drill-hashmap-chaining", "drill-hashmap-resize"} {
		id := id
		t.Run(id+"/reference", func(t *testing.T) {
			t.Parallel()
			p := find(id)
			for i := range p.TestCases {
				res, err := Run(p, p.Solution.Code, &p.TestCases[i], Options{})
				if err != nil || !res.Passed {
					t.Errorf("reference fails case %d (%s): %v %+v", i+1, p.TestCases[i].Note, err, res)
				}
			}
		})
	}
	cases := []struct{ id, why, code string }{
		{"drill-hashmap-chaining", "appends on update instead of replacing the value", `class ChainedHashMap:
    def __init__(self, buckets):
        self.buckets = [[] for _ in range(buckets)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                break
        chain.append([key, value])
        self.count += 1

    def get(self, key):
        for pair in self._chainFor(key):
            if pair[0] == key:
                return pair[1]
        return -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                chain.pop(i)
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
		{"drill-hashmap-chaining", "removes the whole bucket", `class ChainedHashMap:
    def __init__(self, buckets):
        self.buckets = [[] for _ in range(buckets)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                pair[1] = value
                return
        chain.append([key, value])
        self.count += 1

    def get(self, key):
        for pair in self._chainFor(key):
            if pair[0] == key:
                return pair[1]
        return -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                del chain[:]
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
		{"drill-hashmap-chaining", "does not compare keys inside a chain", `class ChainedHashMap:
    def __init__(self, buckets):
        self.buckets = [[] for _ in range(buckets)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                pair[1] = value
                return
        chain.append([key, value])
        self.count += 1

    def get(self, key):
        chain = self._chainFor(key)
        return chain[0][1] if chain else -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                chain.pop(i)
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
		{"drill-hashmap-resize", "grows at exactly 0.75 instead of above it", `class ResizingHashMap:
    def __init__(self):
        self.buckets = [[] for _ in range(4)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def _grow(self):
        old = self.buckets
        self.buckets = [[] for _ in range(2 * len(old))]
        for chain in old:
            for key, value in chain:
                self.buckets[key % len(self.buckets)].append([key, value])

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                pair[1] = value
                return
        chain.append([key, value])
        self.count += 1
        if self.count * 4 >= len(self.buckets) * 3:
            self._grow()

    def get(self, key):
        for pair in self._chainFor(key):
            if pair[0] == key:
                return pair[1]
        return -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                chain.pop(i)
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def bucketCount(self):
        return len(self.buckets)

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
		{"drill-hashmap-resize", "doubles the array without rehashing", `class ResizingHashMap:
    def __init__(self):
        self.buckets = [[] for _ in range(4)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def _grow(self):
        self.buckets = self.buckets + [[] for _ in range(len(self.buckets))]

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                pair[1] = value
                return
        chain.append([key, value])
        self.count += 1
        if self.count * 4 > len(self.buckets) * 3:
            self._grow()

    def get(self, key):
        for pair in self._chainFor(key):
            if pair[0] == key:
                return pair[1]
        return -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                chain.pop(i)
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def bucketCount(self):
        return len(self.buckets)

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
		{"drill-hashmap-resize", "never resizes", `class ResizingHashMap:
    def __init__(self):
        self.buckets = [[] for _ in range(4)]
        self.count = 0

    def _chainFor(self, key):
        return self.buckets[key % len(self.buckets)]

    def _grow(self):
        old = self.buckets
        self.buckets = [[] for _ in range(2 * len(old))]
        for chain in old:
            for key, value in chain:
                self.buckets[key % len(self.buckets)].append([key, value])

    def put(self, key, value):
        chain = self._chainFor(key)
        for pair in chain:
            if pair[0] == key:
                pair[1] = value
                return
        chain.append([key, value])
        self.count += 1
        if False:
            self._grow()

    def get(self, key):
        for pair in self._chainFor(key):
            if pair[0] == key:
                return pair[1]
        return -1

    def remove(self, key):
        chain = self._chainFor(key)
        for i in range(len(chain)):
            if chain[i][0] == key:
                chain.pop(i)
                self.count -= 1
                return True
        return False

    def size(self):
        return self.count

    def bucketCount(self):
        return len(self.buckets)

    def chain(self, index):
        return [[key, value] for key, value in self.buckets[index]]`},
	}
	for _, c := range cases {
		c := c
		t.Run(c.id+"/"+c.why, func(t *testing.T) {
			t.Parallel()
			p := find(c.id)
			for i := range p.TestCases {
				res, err := Run(p, c.code, &p.TestCases[i], Options{})
				if err != nil {
					t.Fatalf("case %d: %v", i+1, err)
				}
				if !res.Passed {
					return
				}
			}
			t.Errorf("code that %s passed every case", c.why)
		})
	}
}
