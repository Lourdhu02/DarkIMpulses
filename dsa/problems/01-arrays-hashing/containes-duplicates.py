def containesDuplicates(nums):
    present = set()
    for num in nums:
        if num in present:
            return True
        present.add(num)
    return False

print(containesDuplicates([1,2,3,4,5]))
