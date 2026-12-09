package judge

import (
	"testing"

	"dsatutor/internal/practice"
)

// TestTreesBalancedDrills checks that the reference solution of each balanced-tree drill passes and that realistic wrong solutions fail: a balance check at the root only, a local-only BST check, single rotations for every case, a plain BST, and stale heights.
func TestTreesBalancedDrills(t *testing.T) {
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
	for _, id := range []string{"drill-is-avl-tree", "drill-avl-rotations", "drill-avl-insert"} {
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
		{"drill-is-avl-tree", "only checks the balance at the root", `def height(node):
    if node is None:
        return 0
    return 1 + max(height(node.left), height(node.right))

def isAVL(root):
    def bst(node, low, high):
        if node is None:
            return True
        if (low is not None and node.val <= low) or (high is not None and node.val >= high):
            return False
        return bst(node.left, low, node.val) and bst(node.right, node.val, high)
    if not bst(root, None, None):
        return False
    return abs(height(root.left) - height(root.right)) <= 1`},
		{"drill-is-avl-tree", "compares each node only with its parent for the BST rule", `def isAVL(root):
    def check(node):
        if node is None:
            return 0
        if node.left is not None and node.left.val >= node.val:
            return -1
        if node.right is not None and node.right.val <= node.val:
            return -1
        left = check(node.left)
        if left < 0:
            return -1
        right = check(node.right)
        if right < 0 or abs(left - right) > 1:
            return -1
        return 1 + max(left, right)
    return check(root) >= 0`},
		{"drill-avl-rotations", "always uses a single rotation", `def rebalanceRoot(root):
    def height(node):
        return 0 if node is None else 1 + max(height(node.left), height(node.right))

    def rotateRight(top):
        pivot = top.left
        top.left = pivot.right
        pivot.right = top
        return pivot

    def rotateLeft(top):
        pivot = top.right
        top.right = pivot.left
        pivot.left = top
        return pivot

    if root is None:
        return None
    balance = height(root.left) - height(root.right)
    if balance > 1:
        return rotateRight(root)
    if balance < -1:
        return rotateLeft(root)
    return root`},
		{"drill-avl-rotations", "treats a balanced child as a zig-zag and double rotates", `def rebalanceRoot(root):
    def height(node):
        return 0 if node is None else 1 + max(height(node.left), height(node.right))

    def rotateRight(top):
        pivot = top.left
        top.left = pivot.right
        pivot.right = top
        return pivot

    def rotateLeft(top):
        pivot = top.right
        top.right = pivot.left
        pivot.left = top
        return pivot

    if root is None:
        return None
    balance = height(root.left) - height(root.right)
    if balance > 1:
        if height(root.left.left) <= height(root.left.right):
            root.left = rotateLeft(root.left)
        return rotateRight(root)
    if balance < -1:
        if height(root.right.right) <= height(root.right.left):
            root.right = rotateRight(root.right)
        return rotateLeft(root)
    return root`},
		{"drill-avl-insert", "never rotates (a plain BST)", `class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None
        self.height = 1


def height(node):
    return node.height if node else 0


def update(node):
    node.height = 1 + max(height(node.left), height(node.right))


def balanceOf(node):
    return height(node.left) - height(node.right)


def rotateRight(top):
    pivot = top.left
    top.left = pivot.right
    pivot.right = top
    update(top)
    update(pivot)
    return pivot


def rotateLeft(top):
    pivot = top.right
    top.right = pivot.left
    pivot.left = top
    update(top)
    update(pivot)
    return pivot


def rebalance(node):
    update(node)
    balance = balanceOf(node)
    if balance > 1:
        if balanceOf(node.left) < 0:
            node.left = rotateLeft(node.left)
        return rotateRight(node)
    if balance < -1:
        if balanceOf(node.right) > 0:
            node.right = rotateRight(node.right)
        return rotateLeft(node)
    return node


class AVLTree:
    def __init__(self):
        self.root = None
        self.count = 0

    def insert(self, val):
        self.root = self._insert(self.root, val)

    def _insert(self, node, val):
        if node is None:
            self.count += 1
            return Node(val)
        if val < node.val:
            node.left = self._insert(node.left, val)
        elif val > node.val:
            node.right = self._insert(node.right, val)
        else:
            return node
        update(node)
        return node

    def height(self):
        return height(self.root)

    def size(self):
        return self.count

    def toList(self):
        if self.root is None:
            return []
        out = []
        queue = [self.root]
        i = 0
        while i < len(queue):
            node = queue[i]
            i += 1
            if node is None:
                out.append(None)
                continue
            out.append(node.val)
            queue.append(node.left)
            queue.append(node.right)
        while out and out[-1] is None:
            out.pop()
        return out`},
		{"drill-avl-insert", "uses a single rotation for left-right and right-left", `class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None
        self.height = 1


def height(node):
    return node.height if node else 0


def update(node):
    node.height = 1 + max(height(node.left), height(node.right))


def balanceOf(node):
    return height(node.left) - height(node.right)


def rotateRight(top):
    pivot = top.left
    top.left = pivot.right
    pivot.right = top
    update(top)
    update(pivot)
    return pivot


def rotateLeft(top):
    pivot = top.right
    top.right = pivot.left
    pivot.left = top
    update(top)
    update(pivot)
    return pivot


def rebalance(node):
    update(node)
    balance = balanceOf(node)
    if balance > 1:
        return rotateRight(node)
    if balance < -1:
        return rotateLeft(node)
    return node


class AVLTree:
    def __init__(self):
        self.root = None
        self.count = 0

    def insert(self, val):
        self.root = self._insert(self.root, val)

    def _insert(self, node, val):
        if node is None:
            self.count += 1
            return Node(val)
        if val < node.val:
            node.left = self._insert(node.left, val)
        elif val > node.val:
            node.right = self._insert(node.right, val)
        else:
            return node
        return rebalance(node)

    def height(self):
        return height(self.root)

    def size(self):
        return self.count

    def toList(self):
        if self.root is None:
            return []
        out = []
        queue = [self.root]
        i = 0
        while i < len(queue):
            node = queue[i]
            i += 1
            if node is None:
                out.append(None)
                continue
            out.append(node.val)
            queue.append(node.left)
            queue.append(node.right)
        while out and out[-1] is None:
            out.pop()
        return out`},
		{"drill-avl-insert", "forgets to update heights after a rotation", `class Node:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None
        self.height = 1


def height(node):
    return node.height if node else 0


def update(node):
    node.height = 1 + max(height(node.left), height(node.right))


def balanceOf(node):
    return height(node.left) - height(node.right)


def rotateRight(top):
    pivot = top.left
    top.left = pivot.right
    pivot.right = top
    return pivot


def rotateLeft(top):
    pivot = top.right
    top.right = pivot.left
    pivot.left = top
    return pivot


def rebalance(node):
    update(node)
    balance = balanceOf(node)
    if balance > 1:
        if balanceOf(node.left) < 0:
            node.left = rotateLeft(node.left)
        return rotateRight(node)
    if balance < -1:
        if balanceOf(node.right) > 0:
            node.right = rotateRight(node.right)
        return rotateLeft(node)
    return node


class AVLTree:
    def __init__(self):
        self.root = None
        self.count = 0

    def insert(self, val):
        self.root = self._insert(self.root, val)

    def _insert(self, node, val):
        if node is None:
            self.count += 1
            return Node(val)
        if val < node.val:
            node.left = self._insert(node.left, val)
        elif val > node.val:
            node.right = self._insert(node.right, val)
        else:
            return node
        return rebalance(node)

    def height(self):
        return height(self.root)

    def size(self):
        return self.count

    def toList(self):
        if self.root is None:
            return []
        out = []
        queue = [self.root]
        i = 0
        while i < len(queue):
            node = queue[i]
            i += 1
            if node is None:
                out.append(None)
                continue
            out.append(node.val)
            queue.append(node.left)
            queue.append(node.right)
        while out and out[-1] is None:
            out.pop()
        return out`},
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
