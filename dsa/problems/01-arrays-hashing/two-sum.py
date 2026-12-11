def twoSum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        partner = target - num
        if partner in seen:
            return [seen[partner], i]
        seen[num] = i
    return[]
print(twoSum([1,2,3,4,5,6,7,8], 15))
