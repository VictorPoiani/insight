BUILDERS = {}

def frame(name):
    def deco(fn):
        BUILDERS[name] = fn
        return fn
    return deco
